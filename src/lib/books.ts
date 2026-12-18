/**
 * Keeping the books right, in plain words.
 *
 * 1. Cash on hand moves with every cash sale and cash expense: it is the last count of the drawer
 *    plus cash in minus cash out since. (Before, it was a fixed number that never changed.)
 * 2. `postingOf` says exactly where an entry goes, both sides, in words a store owner uses.
 * 3. `booksCheck` finds what is missing or doesn't add up — cash that doesn't match the count,
 *    bank lines not yet recorded, days with no sales, double entries, typos, stock below zero —
 *    and says what to do next.
 */
import type { AppState, Entry } from './types';
import { invoiceBalance } from './invoices';
import { billBalance, suggestCategory } from './accounting';
import { uid } from './format';

const DAY = 86_400_000;
const fmtDay = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });

/** Cash sales minus cash expenses, over every entry. */
export const netCash = (entries: Entry[]) => entries.reduce((a, e) => (e.method === 'cash' ? a + (e.type === 'sale' ? e.amount : -e.amount) : a), 0);

/** Give old saved data a starting point, so cash moves with entries from now on. */
export function withCashAnchor(s: AppState, today: string): AppState {
  if (s.ui?.cashCount) return s;
  return { ...s, ui: { ...s.ui, cashCount: { date: today, amount: s.profile.cashOnHand, baseline: netCash(s.entries), estimated: true } } };
}

/** Money in the drawer now, as the books say. */
export function expectedCash(s: AppState): number {
  const c = s.ui?.cashCount;
  if (!c) return s.profile.cashOnHand;
  return Math.round((c.amount + netCash(s.entries) - c.baseline) * 100) / 100;
}

/** Record a count of the drawer. Returns the new state and how far off the books were (+ = extra cash). */
export function countCash(s: AppState, counted: number, today: string): { state: AppState; diff: number } {
  const diff = Math.round((counted - expectedCash(s)) * 100) / 100;
  const state: AppState = {
    ...s,
    profile: { ...s.profile, cashOnHand: counted },
    ui: { ...s.ui, cashCount: { date: today, amount: counted, baseline: netCash(s.entries) }, cashMismatch: Math.abs(diff) >= 1 ? { date: today, diff } : undefined },
  };
  return { state, diff };
}

// ---------- where an entry goes ----------
export interface PostingLine { account: string; plain: string; change: '+' | '−'; amount: number }

const moneyAccount = (m: Entry['method']) => (m === 'cash' ? { account: 'Cash on hand', plain: 'money in your drawer' } : { account: 'Bank & e-wallet', plain: m === 'ewallet' ? 'money in your e-wallet' : 'money in your bank' });

/** Both sides of an entry, the way an accountant would post it — said simply. */
export function postingOf(e: Pick<Entry, 'type' | 'amount' | 'category' | 'method'>): PostingLine[] {
  const money = moneyAccount(e.method);
  if (e.type === 'sale') {
    if (e.category === 'Utang collections' || e.category === 'Invoice payments') {
      return [
        { ...money, change: '+', amount: e.amount },
        { account: e.category, plain: 'a customer paid what they owed you (counted as earned when paid)', change: '+', amount: e.amount },
      ];
    }
    return [
      { ...money, change: '+', amount: e.amount },
      { account: e.category, plain: 'money you earned this year', change: '+', amount: e.amount },
    ];
  }
  const what = e.category === 'Inventory / restock' ? { account: 'Inventory / restock', plain: 'what the goods you sell cost you' }
    : e.category === 'Equipment' ? { account: 'Equipment', plain: 'something you own and keep using (like a freezer)' }
    : e.category === 'Loan payment' ? { account: 'Loan payment', plain: 'paying back a loan: what you owe goes down' }
    : e.category === 'Other' ? { account: 'Other', plain: 'spending without a clear category — pick one if you can' }
    : { account: e.category, plain: 'a cost of running the business' };
  return [
    { ...what, change: '+', amount: e.amount },
    { ...money, change: '−', amount: e.amount },
  ];
}

/** Short "where it went" text for a table row. */
export const postingShort = (e: Pick<Entry, 'type' | 'amount' | 'category' | 'method'>) =>
  postingOf(e).map((l) => `${l.account} ${l.change === '+' ? '↑' : '↓'}`).join(' · ');

// ---------- books check ----------
export type CheckLevel = 'fix' | 'check' | 'tip';
export interface BookIssue {
  id: string;
  level: CheckLevel;
  title: string;
  /** Why it matters, in one sentence. */
  why: string;
  /** What to do next. */
  todo: string;
  action?: { label: string; href: string };
  /** Can the owner mark it as fine? */
  canDismiss?: boolean;
  /** A safe change Centimo can make for the owner, explained in plain words before it is made. */
  fix?: AutoFix;
}

export interface AutoFix {
  label: string;
  /** Exactly what will change. */
  explain: string;
  apply: (s: AppState) => AppState;
}

/** Turn bank / e-wallet lines waiting for review into sales and expenses. */
export function addBankLines(s: AppState, ids: string[], cats: Record<string, string> = {}): AppState {
  const entries: Entry[] = [];
  const bankFeed = s.bankFeed.map((t) => {
    if (!ids.includes(t.id) || t.status !== 'review') return t;
    const category = cats[t.id] ?? t.category ?? suggestCategory(t, s.bankRules) ?? guessCategory(t.description, t.amount > 0 ? 'sale' : 'expense') ?? (t.amount > 0 ? 'Other income' : 'Other');
    const entryId = uid();
    entries.push({ id: entryId, date: t.date, type: t.amount > 0 ? 'sale' : 'expense', amount: Math.abs(t.amount), category, method: t.account === 'ewallet' ? 'ewallet' : 'bank', note: t.description, ref: t.id });
    return { ...t, status: 'added' as const, category, entryId };
  });
  return { ...s, bankFeed, entries: [...s.entries, ...entries] };
}

const GUESS: [RegExp, string][] = [
  [/\b(jeep|jeepney|grab|tricycle|trike|taxi|fare|pamasahe|plete|gas|gasoline|diesel|petron|shell|caltex|toll|parking|lbc|delivery fee)\b/i, 'Transport'],
  [/\b(kuryente|electric|electricity|meralco|more power|power bill)\b/i, 'Electricity'],
  [/\b(tubig|water|waterworks|water district)\b/i, 'Water'],
  [/\b(rent|upa|renta|lease)\b/i, 'Rent'],
  [/\b(sweldo|sahod|salary|salaries|helper|tindera|wage)\b/i, 'Salaries'],
  [/\b(permit|bir|barangay clearance|mayor'?s|tax|buwis)\b/i, 'Taxes & permits'],
  [/\b(freezer|ref|refrigerator|stove|kalan|scale|timbangan|equipment)\b/i, 'Equipment'],
  [/\b(loan|hulog|amortization|utang sa bangko)\b/i, 'Loan payment'],
  [/\b(plastic|supot|cups?|straw|packaging|bags?|tissue|sabon|cleaning|ballpen|paper)\b/i, 'Supplies'],
  [/\b(stock|restock|paninda|supplier|wholesale|grocery|bigas|rice|sugar|asukal|softdrinks?|noodles|sardinas|sardines|coffee|kape|eggs?|itlog|flour|harina)\b/i, 'Inventory / restock'],
];
/** Best guess at an expense category from a note like "pamasahe sa palengke". */
export function guessCategory(note: string | undefined, type: Entry['type']): string | undefined {
  if (!note || type !== 'expense') return undefined;
  return GUESS.find(([re]) => re.test(note))?.[1];
}

export interface BooksCheck {
  issues: BookIssue[];
  own: number;
  owe: number;
  cash: number;
  ok: boolean;
}

export function booksCheck(s: AppState, today: string, own = 0, owe = 0): BooksCheck {
  const issues: BookIssue[] = [];
  const okList = new Set(s.ui?.okChecks ?? []);
  const add = (i: BookIssue) => { if (!okList.has(i.id)) issues.push(i); };
  const peso = (n: number) => `₱${Math.round(Math.abs(n)).toLocaleString('en-PH')}`;
  const cash = expectedCash(s);
  const c = s.ui?.cashCount;

  // Cash that doesn't match
  if (s.ui?.cashMismatch) {
    const d = s.ui.cashMismatch.diff;
    add({ id: `mismatch:${s.ui.cashMismatch.date}`, level: 'fix', title: d < 0 ? `Your cash is short by ${peso(d)}` : `You have ${peso(d)} more cash than the books say`,
      why: d < 0 ? 'The drawer had less than your records say should be there. Usually an expense wasn’t recorded, or a sale was typed too high.' : 'The drawer had more than your records say. Usually a sale wasn’t recorded.',
      todo: d < 0 ? `Think back to ${fmtDay(s.ui.cashMismatch.date)}: did you pay for something in cash (stock, transport, load)? Add it as an expense. If you can’t find it, accept the count.` : 'Add the sale you forgot. If you can’t find it, accept the count.',
      action: { label: d < 0 ? 'Add a missing expense' : 'Add a missing sale', href: '#/books?add=' + (d < 0 ? 'expense' : 'sale') },
      fix: { label: 'Accept my count', explain: `Keeps the ${peso(c?.amount ?? 0)} you counted as your real cash and clears this warning. Nothing else changes.`, apply: (x) => ({ ...x, ui: { ...x.ui, cashMismatch: undefined } }) } });
  }
  if (cash < 0) {
    add({ id: 'cash-negative', level: 'fix', title: 'Your cash went below ₱0', why: 'A drawer can’t hold less than nothing, so something is missing: a cash sale, or money you put in.', todo: 'Add the missing cash sale, or count your drawer so Centimo starts again from the real amount.', action: { label: 'Count my cash', href: '#/books?count=1' },
      fix: { label: 'Start my cash at ₱0', explain: 'Sets the cash in your drawer to ₱0 from today, so it is no longer below zero. Your sales and expenses stay the same. Count your cash later to put in the real amount.', apply: (x) => ({ ...x, profile: { ...x.profile, cashOnHand: 0 }, ui: { ...x.ui, cashCount: { date: today, amount: 0, baseline: netCash(x.entries), estimated: true }, cashMismatch: undefined } }) } });
  }
  if (!c || c.estimated) {
    add({ id: 'cash-never', level: 'tip', title: 'Count your cash drawer once', why: 'Then Centimo can tell you when a sale or expense was missed.', todo: 'Count the money in your drawer and type the total. Takes a minute.', action: { label: 'Count my cash', href: '#/books?count=1' } });
  } else if (Date.parse(today) - Date.parse(c.date) > 7 * DAY) {
    add({ id: `cash-old:${c.date}`, level: 'tip', title: `Last cash count was ${fmtDay(c.date)}`, why: 'Counting once a week catches mistakes while you still remember them.', todo: 'Count your drawer at closing time today.', action: { label: 'Count my cash', href: '#/books?count=1' }, canDismiss: true });
  }

  // Bank and e-wallet lines not yet in the books
  const waiting = (s.bankFeed ?? []).filter((t) => t.status === 'review');
  if (waiting.length) {
    const inn = waiting.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
    const out = waiting.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0);
    add({ id: 'bank-waiting', level: 'fix', title: `${waiting.length} bank or e-wallet payment${waiting.length === 1 ? '' : 's'} not in your books yet`,
      why: `${inn ? `${peso(inn)} came in` : ''}${inn && out ? ' and ' : ''}${out ? `${peso(out)} went out` : ''} that your books don’t show, so your totals are off.`,
      todo: 'Open each one and tap Add (it becomes a sale or expense), or Exclude if it’s personal or a transfer between your own accounts.', action: { label: 'Review payments', href: '#/banking' },
      fix: { label: 'Add them all to my books', explain: `Adds all ${waiting.length} as sales (money in) or expenses (money out), each with the category Centimo thinks fits. You can change any of them later in Bank transactions.`, apply: (x) => addBankLines(x, waiting.map((t) => t.id)) } });
  }

  // Days with no sales
  const saleDays = new Set(s.entries.filter((e) => e.type === 'sale').map((e) => e.date));
  const first = s.entries.map((e) => e.date).sort()[0];
  if (first && saleDays.size >= 5) {
    const gaps: string[] = [];
    for (let i = 1; i <= 14; i++) {
      const d = new Date(Date.parse(today) - i * DAY).toISOString().slice(0, 10);
      if (d < first) break;
      if (!saleDays.has(d)) gaps.push(d);
    }
    if (gaps.length && gaps.length <= 10) {
      add({ id: `gaps:${gaps[0]}`, level: 'check', title: `No sales recorded on ${gaps.slice(0, 4).map(fmtDay).join(', ')}${gaps.length > 4 ? ` and ${gaps.length - 4} more day${gaps.length - 4 === 1 ? '' : 's'}` : ''}`,
        why: 'If the store was open, those sales are missing — your profit and credit score will look lower than they really are.', todo: 'Add the sales for those days (a rough total from your notebook is fine). If the store was closed, tap “That’s right”.',
        action: { label: 'Add a sale', href: '#/books?add=sale' }, canDismiss: true });
    }
  }

  // Possible double entries
  const seen = new Map<string, Entry[]>();
  s.entries.filter((e) => !e.ref).forEach((e) => { const k = `${e.date}|${e.type}|${e.amount}|${e.category}|${e.method}`; seen.set(k, [...(seen.get(k) ?? []), e]); });
  const dups = [...seen.values()].filter((xs) => xs.length > 1 && Date.parse(today) - Date.parse(xs[0].date) <= 60 * DAY);
  if (dups.length) {
    const x = dups[0][0];
    add({ id: `dup:${x.date}:${x.amount}:${x.category}`, level: 'check', title: `Maybe added twice: ${peso(x.amount)} ${x.category} on ${fmtDay(x.date)}`,
      why: 'Two entries with the same day, amount and category are often the same sale or expense typed twice.', todo: 'If it happened only once, delete one of them in Bookkeeping. If it really happened twice, tap “That’s right”.',
      action: { label: 'See entries', href: '#/books' }, canDismiss: true,
      fix: { label: 'Delete the extra one', explain: `Deletes one of the two ${peso(x.amount)} ${x.category} entries on ${fmtDay(x.date)} and keeps the other.`, apply: (st) => ({ ...st, entries: st.entries.filter((e) => e.id !== dups[0][1].id) }) } });
  }

  // Amounts far bigger than usual (a typo, like an extra zero)
  const byCat = new Map<string, number[]>();
  s.entries.forEach((e) => byCat.set(`${e.type}|${e.category}`, [...(byCat.get(`${e.type}|${e.category}`) ?? []), e.amount]));
  for (const e of s.entries.filter((x) => Date.parse(today) - Date.parse(x.date) <= 30 * DAY)) {
    const xs = (byCat.get(`${e.type}|${e.category}`) ?? []).slice().sort((a, b) => a - b);
    if (xs.length < 6) continue;
    const median = xs[Math.floor(xs.length / 2)];
    if (median > 0 && e.amount >= median * 10 && e.amount >= 1000) {
      add({ id: `big:${e.id}`, level: 'check', title: `${peso(e.amount)} for ${e.category} on ${fmtDay(e.date)} is much bigger than usual`,
        why: `Your usual ${e.category} ${e.type === 'sale' ? 'sale' : 'cost'} is about ${peso(median)}. An extra zero is an easy mistake.`, todo: 'If it’s a typo, delete it and add the right amount. If it’s correct, tap “That’s right”.',
        action: { label: 'See entries', href: '#/books' }, canDismiss: true,
        // An extra zero is the usual typo: offer the amount without it, when that looks normal.
        fix: e.amount % 10 === 0 && e.amount / 10 <= median * 3 ? { label: `Change it to ${peso(e.amount / 10)}`, explain: `Changes this ${e.category} entry from ${peso(e.amount)} to ${peso(e.amount / 10)} (removes one zero).`, apply: (st) => ({ ...st, entries: st.entries.map((x) => (x.id === e.id ? { ...x, amount: e.amount / 10 } : x)) }) } : undefined });
      break;
    }
  }

  // Dated in the future
  const future = s.entries.filter((e) => e.date > today);
  if (future.length) add({ id: 'future', level: 'fix', title: `${future.length} entr${future.length === 1 ? 'y is' : 'ies are'} dated in the future`, why: 'They count in a month that hasn’t happened yet, so this month looks wrong.', todo: 'Open Bookkeeping and fix the date.', action: { label: 'See entries', href: '#/books' },
    fix: { label: 'Fix the dates', explain: 'Wrong year? Centimo changes it to this year. Otherwise it moves the entry to today.', apply: (st) => ({ ...st, entries: st.entries.map((e) => { if (e.date <= today) return e; const sameYear = today.slice(0, 4) + e.date.slice(4); return { ...e, date: sameYear <= today ? sameYear : today }; }) }) } });

  // Stock below zero
  const neg = s.products.filter((p) => p.stock < 0);
  if (neg.length) add({ id: 'stock-negative', level: 'fix', title: `You sold more ${neg[0].name} than you have${neg.length > 1 ? ` (and ${neg.length - 1} more product${neg.length > 2 ? 's' : ''})` : ''}`, why: 'Stock can’t go below zero, so a restock was not recorded.', todo: 'Add the stock you bought in Products, and the money you paid as an Inventory / restock expense.', action: { label: 'Open products', href: '#/store?tab=products' },
    fix: { label: 'Set stock to 0', explain: `Sets ${neg.map((p) => p.name).join(', ')} to 0 left. When you restock, add the new stock and what you paid.`, apply: (st) => ({ ...st, products: st.products.map((p) => (p.stock < 0 ? { ...p, stock: 0 } : p)) }) } });

  // Sales but no stock bought in 30 days
  const last30 = s.entries.filter((e) => Date.parse(today) - Date.parse(e.date) <= 30 * DAY);
  if (s.products.length && last30.some((e) => e.type === 'sale') && !last30.some((e) => e.type === 'expense' && /inventory|restock/i.test(e.category))) {
    add({ id: `no-restock:${today.slice(0, 7)}`, level: 'check', title: 'No stock bought in the last 30 days', why: 'You’re selling, so you probably bought stock too. Without it, your profit looks bigger than it is.', todo: 'Add what you paid suppliers as Inventory / restock expenses.', action: { label: 'Add an expense', href: '#/books?add=expense' }, canDismiss: true });
  }

  // "Other" spending
  const month = today.slice(0, 7);
  const exp = s.entries.filter((e) => e.type === 'expense' && e.date.startsWith(month));
  const other = exp.filter((e) => e.category === 'Other').reduce((a, e) => a + e.amount, 0);
  const total = exp.reduce((a, e) => a + e.amount, 0);
  const sortable = exp.filter((e) => e.category === 'Other' && guessCategory(e.note, 'expense'));
  if (total > 0 && other / total > 0.2) add({ id: `other:${month}`, level: 'tip', title: `${peso(other)} of this month’s spending is “Other”`, why: 'Clear categories show where money goes and make taxes easier.', todo: 'Change “Other” to the real category (Transport, Supplies, Rent…).', action: { label: 'See entries', href: '#/books' }, canDismiss: true,
    fix: sortable.length ? { label: `Sort ${sortable.length} for me`, explain: `Reads the notes and moves ${sortable.length} “Other” expense${sortable.length === 1 ? '' : 's'} to the right category (for example “pamasahe” → Transport). The rest stay as they are.`, apply: (st) => ({ ...st, entries: st.entries.map((e) => (sortable.some((x) => x.id === e.id) ? { ...e, category: guessCategory(e.note, 'expense')! } : e)) }) } : undefined });

  // People who owe you / bills you owe, late
  const lateUtang = s.invoices.filter((i) => invoiceBalance(i) > 0 && i.dueDate < today);
  if (lateUtang.length) add({ id: `utang-late:${today}`, level: 'check', title: `${lateUtang.length} customer${lateUtang.length === 1 ? '' : 's'} late paying utang`, why: `${peso(lateUtang.reduce((a, i) => a + invoiceBalance(i), 0))} is owed to you and past the promised date.`, todo: 'Send a friendly reminder from the Utang tab.', action: { label: 'Open utang', href: '#/store?tab=utang' } });
  const lateBills = s.bills.filter((b) => billBalance(b) > 0 && b.dueDate < today);
  if (lateBills.length) add({ id: `bills-late:${today}`, level: 'check', title: `${lateBills.length} bill${lateBills.length === 1 ? '' : 's'} past due`, why: 'Late bills can mean penalties, and they lower your credit score.', todo: 'Pay them, or record the payment if you already paid.', action: { label: 'Open bills', href: '#/store?tab=bills' } });

  const order: Record<CheckLevel, number> = { fix: 0, check: 1, tip: 2 };
  issues.sort((a, b) => order[a.level] - order[b.level]);
  return { issues, own, owe, cash, ok: !issues.some((i) => i.level !== 'tip') };
}
