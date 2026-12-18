/**
 * Centi, the money buddy: a small on-device assistant.
 * It reads what the owner types (English, Tagalog or Hiligaynon words), answers from the books saved on this
 * device, and proposes actions (record a sale, open a page, start a tutorial) that the owner confirms.
 * Nothing leaves the phone, and it never changes the books without a tap on "Add it".
 */
import type { AppState, Entry } from './types';
import type { Mood } from '../components/Mascot';
import { parseQuick } from './quick';
import { invoiceBalance, invoiceStatus } from './invoices';
import { billBalance, billStatus } from './accounting';
import { lowStock } from './inventory';
import { budgetStatus } from './budgets';
import { scoreBusiness } from './creditScore';
import { PERCENTAGE_TAX_RATE } from './tax';
import { php } from './format';
import { TOURS, type TourId } from './tours';

export type BuddyAction =
  | { kind: 'add'; entry: Omit<Entry, 'id'> }
  | { kind: 'go'; href: string; label: string }
  | { kind: 'tour'; tour: string; label: string }
  | { kind: 'undo'; entryId: string; label: string };

export interface BuddyLine { label: string; value: string; tone?: 'good' | 'bad' | 'warn' }
export interface BuddyReply { text: string; lines?: BuddyLine[]; actions?: BuddyAction[]; chips?: string[]; mood?: Mood }

const DAY = 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s: string, n: number) => iso(new Date(parse(s).getTime() + n * DAY));

interface Period { from: string; to: string; label: string }

/** "today", "kahapon", "this week", "last month"… Defaults to this month. */
export function periodOf(t: string, today: string): Period {
  const d = parse(today);
  const monthStart = iso(new Date(d.getFullYear(), d.getMonth(), 1));
  if (/\b(yesterday|kahapon|kagapon)\b/.test(t)) { const y = addDays(today, -1); return { from: y, to: y, label: 'yesterday' }; }
  if (/\b(today|ngayon|subong|karon)\b/.test(t)) return { from: today, to: today, label: 'today' };
  if (/\blast week\b|\bnakaraang linggo\b/.test(t)) { const s = addDays(today, -((d.getDay() + 6) % 7) - 7); return { from: s, to: addDays(s, 6), label: 'last week' }; }
  if (/\b(week|linggo|semana)\b/.test(t)) return { from: addDays(today, -((d.getDay() + 6) % 7)), to: today, label: 'this week' };
  if (/\blast month\b|\bnakaraang buwan\b/.test(t)) {
    const s = new Date(d.getFullYear(), d.getMonth() - 1, 1), e = new Date(d.getFullYear(), d.getMonth(), 0);
    return { from: iso(s), to: iso(e), label: 'last month' };
  }
  if (/\b(year|taon|tuig)\b/.test(t)) return { from: `${d.getFullYear()}-01-01`, to: today, label: 'this year' };
  return { from: monthStart, to: today, label: 'this month' };
}

const within = (e: Entry, p: Period) => e.date >= p.from && e.date <= p.to;
const sum = (es: Entry[]) => es.reduce((a, e) => a + e.amount, 0);
const customerName = (s: AppState, id: string) => s.customers.find((c) => c.id === id)?.name ?? 'A customer';
const supplierName = (s: AppState, id: string) => s.suppliers.find((c) => c.id === id)?.name ?? 'A supplier';

export const STARTER_CHIPS = ['How am I doing?', 'Sold 500 gcash', 'Spent 300 on transport', 'Who owes me?', 'Bills due', 'Teach me the basics'];

/** What Centi says when the chat opens: today's numbers and anything that needs the owner. */
export function briefing(s: AppState, today: string): BuddyReply {
  const name = (s.account.name || s.profile.owner || '').split(/\s+/)[0];
  const hello = name ? `Hi ${name}!` : 'Hi!';
  if (!s.entries.length && !s.invoices.length && !s.posSales.length) {
    return {
      mood: 'wave',
      text: `${hello} I'm Centi, your money buddy. Your books are empty, so let's start small: tell me your first sale or expense, like "sold 1200 gcash" or "gastos 300 pamasahe". I'll do the bookkeeping.`,
      chips: ['Sold 1200 gcash', 'Gastos 300 transport', 'Teach me the basics', 'What can you do?'],
    };
  }
  const t = { from: today, to: today, label: 'today' };
  const m = periodOf('', today);
  const todaySales = sum(s.entries.filter((e) => e.type === 'sale' && within(e, t)));
  const mSales = sum(s.entries.filter((e) => e.type === 'sale' && within(e, m)));
  const mExp = sum(s.entries.filter((e) => e.type === 'expense' && within(e, m)));
  const lines: BuddyLine[] = [
    { label: 'Sales today', value: php(todaySales) },
    { label: 'Profit this month', value: php(mSales - mExp), tone: mSales - mExp >= 0 ? 'good' : 'bad' },
  ];
  const overdue = s.invoices.filter((i) => invoiceStatus(i, today) === 'overdue');
  if (overdue.length) lines.push({ label: 'Overdue from customers', value: `${overdue.length} · ${php(overdue.reduce((a, i) => a + invoiceBalance(i), 0))}`, tone: 'warn' });
  const due = s.bills.filter((b) => billBalance(b) > 0 && b.dueDate <= addDays(today, 7));
  if (due.length) lines.push({ label: 'Bills due within 7 days', value: `${due.length} · ${php(due.reduce((a, b) => a + billBalance(b), 0))}`, tone: 'warn' });
  const low = lowStock(s.products);
  if (low.length) lines.push({ label: 'Low on stock', value: `${low.length} item${low.length > 1 ? 's' : ''}`, tone: 'warn' });
  const unread = s.alerts.filter((a) => !a.read).length;
  if (unread) lines.push({ label: 'Scam alerts to read', value: String(unread), tone: 'bad' });
  return {
    mood: 'happy',
    text: `${hello} Here's your business right now. Tell me a sale or expense to record, or ask me anything about your money.`,
    lines,
    chips: ['How am I doing?', 'Who owes me?', 'Bills due', 'Top expenses', 'What can you do?'],
  };
}

const TOUR_WORDS: [RegExp, TourId, string][] = [
  [/\b(basic|basics|start|app|everything|around)\b/, 'basics', 'the basics'],
  [/\b(store|tindahan|shop)\b/, 'store', 'your store'],
  [/\b(balance|balanced|missing|mismatch|count|kulang|sobra|check my books|chart of accounts|accounts)\b/, 'bookscheck', 'checking your books'],
  [/\b(scan|receipt|resibo)\b/, 'books', 'scanning receipts'],
  [/\b(pos|sell|selling|benta|cashier|tinda)\b/, 'pos', 'selling'],
  [/\b(invoice|invoices|utang|singil)\b/, 'invoices', 'invoices and utang'],
  [/\b(stock|inventory|paninda|product)\b/, 'inventory', 'stock'],
  [/\b(bill|bills|bayarin|supplier)\b/, 'bills', 'bills'],
  [/\b(tax|bir|file|filing)\b/, 'tax', 'taxes'],
  [/\b(credit|score|loan|loans|borrow)\b/, 'credit', 'credit and loans'],
  [/\b(budget|budgets|goal|ipon)\b/, 'budgets', 'budgets'],
  [/\b(scam|security|bantay|safe)\b/, 'security', 'scam protection'],
  [/\b(report|reports)\b/, 'reports', 'reports'],
  [/\b(book|books|bookkeeping|record)\b/, 'books', 'bookkeeping'],
];

const PAGES: [RegExp, string, string][] = [
  [/\b(scan|receipt|resibo)\b/, '#/books?scan', 'Scan a receipt'],
  [/\b(store|tindahan|shop)\b/, '#/store', 'My store'],
  [/\b(pos|sell|cashier)\b/, '#/store?tab=sell', 'Sell'],
  [/\b(invoice|invoices|utang)\b/, '#/store?tab=utang', 'Utang'],
  [/\b(stock|inventory|products?)\b/, '#/store?tab=products', 'My products'],
  [/\b(bills?|suppliers?)\b/, '#/store?tab=bills', 'What I owe'],
  [/\b(tax|bir)\b/, '#/tax', 'Tax'],
  [/\b(file|filing|returns?)\b/, '#/filing', 'Tax filing'],
  [/\b(credit|score)\b/, '#/credit', 'Credit score'],
  [/\b(loans?)\b/, '#/loans', 'Loans'],
  [/\b(budgets?)\b/, '#/budgets', 'Budgets'],
  [/\b(security|bantay|scams?|alerts?)\b/, '#/security', 'Bantay (security)'],
  [/\b(reports?|p&l)\b/, '#/reports', 'Reports'],
  [/\b(books|bookkeeping|entries)\b/, '#/books', 'Bookkeeping'],
  [/\b(profile|settings|account)\b/, '#/profile', 'Profile'],
  [/\b(home|dashboard)\b/, '#/dashboard', 'Home'],
];

const ASK = /\b(how much|magkano|pila|ilan|what|ano|which|who|sino|show|list|total|did i|do i|am i|my|ko|ang)\b|\?/;
const RECORD = /\b(sold|sale|sales|benta|nabenta|nagbenta|received|natanggap|got paid|bayad sa akin|spent|spend|expense|gastos|gasto|galastos|bought|bili|binili|paid|nagbayad|bayad)\b/;

/** Answer one message. Pure: reads the state, returns words and proposed actions. */
export function respond(s: AppState, input: string, today: string): BuddyReply {
  const t = input.toLowerCase().replace(/[’']/g, "'").trim();
  if (!t) return briefing(s, today);

  if (/^(hi|hello|hey|yo|kumusta|musta|maayong|good (morning|afternoon|evening))\b/.test(t) && t.split(/\s+/).length <= 4) return briefing(s, today);

  if (/\b(what can you do|help|tulong|bulig|commands?|what are you|who are you)\b/.test(t)) {
    return {
      mood: 'happy',
      text: 'I can keep your books with you. Try:',
      lines: [
        { label: 'Record', value: '"sold 850 gcash", "gastos 300 transport", "paid rent 3000 yesterday"' },
        { label: 'Ask', value: '"profit this month", "sales last week", "top expenses", "who owes me?"' },
        { label: 'Check', value: '"bills due", "low stock", "credit score", "tax estimate", "scam alerts"' },
        { label: 'Go', value: '"open invoices", "scan a receipt", "teach me POS"' },
        { label: 'Fix', value: '"undo" removes the last thing you recorded' },
      ],
      chips: ['Sold 500 gcash', 'Profit this month', 'Teach me the basics'],
    };
  }

  // The list of every tutorial
  if (/\b(tutorials|guides|tips|all tutorials|lessons)\b/.test(t)) {
    return { mood: 'happy', text: 'Pick one. Each is a few short steps:', actions: Object.values(TOURS).map((x) => ({ kind: 'tour' as const, tour: x.id, label: x.name })) };
  }

  // Tutorials: "teach me", "how do I", "paano", "tutorial"
  if (/\b(teach|tutorial|guide|paano|how do i|how to|show me how|turo)\b/.test(t)) {
    const hit = TOUR_WORDS.find(([re]) => re.test(t)) ?? TOUR_WORDS[0];
    return { mood: 'happy', text: `Sure! I'll walk you through ${hit[2]}, one step at a time.`, actions: [{ kind: 'tour', tour: hit[1], label: `Start: ${hit[2]}` }] };
  }

  // Undo the last thing recorded
  if (/\b(undo|delete last|remove last|bawi|bawiin|mali|wrong)\b/.test(t)) {
    const last = s.entries[s.entries.length - 1];
    if (!last) return { mood: 'think', text: 'There is nothing to undo yet.' };
    return {
      mood: 'think',
      text: `The last thing recorded is a ${last.type} of ${php(last.amount)} (${last.category}) on ${last.date}. Remove it?`,
      actions: [{ kind: 'undo', entryId: last.id, label: 'Remove it' }],
    };
  }

  // Open a page
  if (/^(open|go to|goto|show me|buksan|open the|take me to)\b/.test(t)) {
    const hit = PAGES.find(([re]) => re.test(t));
    if (hit) return { mood: 'happy', text: `Opening ${hit[2]}.`, actions: [{ kind: 'go', href: hit[1], label: `Open ${hit[2]}` }] };
  }

  // Record a sale or an expense: has an amount, a recording word, and isn't a question
  const hasAmount = /\d/.test(t);
  if (hasAmount && RECORD.test(t) && !ASK.test(t)) {
    const q = parseQuick(t.replace(/\b(sold|nabenta|nagbenta|received|natanggap|got paid)\b/g, 'sale').replace(/\b(spent|spend|bought|binili|nagbayad|paid)\b/g, 'expense'));
    if (q?.amount) {
      const p = periodOf(t, today);
      const date = p.label === 'yesterday' ? p.from : today;
      const note = input.replace(/\d[\d,]*(\.\d+)?/g, '').replace(/\b(sold|sale|benta|nabenta|spent|expense|gastos|gasto|paid|bought|bili|binili|for|on|sa|ng|gcash|maya|cash|bank|yesterday|kahapon|today|ngayon|php|pesos?|₱)\b/gi, '').replace(/\s+/g, ' ').trim();
      const entry: Omit<Entry, 'id'> = { type: q.type!, amount: q.amount, category: q.category!, method: q.method!, date, note: note.length > 2 ? note.slice(0, 60) : undefined };
      return {
        mood: 'happy',
        text: `Got it. Record this ${entry.type}?`,
        lines: [
          { label: entry.type === 'sale' ? 'Sale' : 'Expense', value: php(entry.amount), tone: entry.type === 'sale' ? 'good' : undefined },
          { label: 'Category', value: entry.category },
          { label: 'Paid via', value: entry.method === 'ewallet' ? 'E-wallet' : entry.method === 'bank' ? 'Bank' : 'Cash' },
          { label: 'Date', value: entry.date === today ? 'Today' : entry.date },
        ],
        actions: [{ kind: 'add', entry }],
      };
    }
  }

  const p = periodOf(t, today);

  if (/\b(how am i doing|summary|overview|kumusta (ang )?(negosyo|business)|status|update)\b/.test(t)) {
    const prev = periodOf('last month', today);
    const cur = s.entries.filter((e) => within(e, p)), old = s.entries.filter((e) => within(e, prev));
    const profit = sum(cur.filter((e) => e.type === 'sale')) - sum(cur.filter((e) => e.type === 'expense'));
    const before = sum(old.filter((e) => e.type === 'sale')) - sum(old.filter((e) => e.type === 'expense'));
    const b = briefing(s, today);
    const change = before ? ((profit - before) / Math.abs(before)) * 100 : 0;
    return {
      ...b,
      mood: profit >= before ? 'cheer' : 'think',
      text: before ? `Profit ${p.label} is ${php(profit)}, ${change >= 0 ? 'up' : 'down'} ${Math.abs(change).toFixed(0)}% from last month${profit >= before ? '. Nice work!' : '. Let\'s look at your top expenses.'}` : `Profit ${p.label} is ${php(profit)}.`,
    };
  }

  if (/\b(top|biggest|largest|most|saan napunta|where.*(money|go))\b/.test(t) && /\b(expense|expenses|spend|spending|gastos|cost|money)\b/.test(t)) {
    const m = new Map<string, number>();
    s.entries.filter((e) => e.type === 'expense' && within(e, p)).forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
    const top = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!top.length) return { mood: 'think', text: `No expenses recorded ${p.label} yet.` };
    return { mood: 'think', text: `Your biggest expenses ${p.label}:`, lines: top.map(([c, v]) => ({ label: c, value: php(v) })), chips: ['Set a budget', 'Profit this month'] };
  }

  if (/\b(profit|net|tubo|ganansya|kinita|income)\b/.test(t)) {
    const es = s.entries.filter((e) => within(e, p));
    const sales = sum(es.filter((e) => e.type === 'sale')), exp = sum(es.filter((e) => e.type === 'expense'));
    return { mood: sales - exp >= 0 ? 'happy' : 'think', text: `Profit ${p.label}: ${php(sales - exp)}.`, lines: [{ label: 'Sales', value: php(sales), tone: 'good' }, { label: 'Expenses', value: php(exp) }, { label: 'Profit', value: php(sales - exp), tone: sales - exp >= 0 ? 'good' : 'bad' }] };
  }

  if (/\b(sale|sales|sold|sell|benta|kita|revenue|earn|earned)\b/.test(t)) {
    const es = s.entries.filter((e) => e.type === 'sale' && within(e, p));
    const by = (m: Entry['method']) => sum(es.filter((e) => e.method === m));
    return { mood: 'happy', text: `Sales ${p.label}: ${php(sum(es))} from ${es.length} record${es.length === 1 ? '' : 's'}.`, lines: [{ label: 'Cash', value: php(by('cash')) }, { label: 'E-wallet', value: php(by('ewallet')) }, { label: 'Bank', value: php(by('bank')) }] };
  }

  if (/\b(expense|expenses|spent|spend|spending|gastos|gasto|cost)\b/.test(t)) {
    const es = s.entries.filter((e) => e.type === 'expense' && within(e, p));
    return { mood: 'think', text: `Expenses ${p.label}: ${php(sum(es))} from ${es.length} record${es.length === 1 ? '' : 's'}.`, chips: ['Top expenses this month'] };
  }

  if (/\b(owe|owes|utang|receivable|unpaid|singil|collect|sumisingil)\b/.test(t)) {
    const open = s.invoices.filter((i) => invoiceBalance(i) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (!open.length) return { mood: 'cheer', text: 'Nobody owes you right now. All paid up!' };
    return {
      mood: 'think',
      text: `${open.length} customer${open.length > 1 ? 's owe' : ' owes'} you ${php(open.reduce((a, i) => a + invoiceBalance(i), 0))}:`,
      lines: open.slice(0, 6).map((i) => ({ label: `${customerName(s, i.customerId)} · ${i.number}`, value: php(invoiceBalance(i)), tone: invoiceStatus(i, today) === 'overdue' ? 'warn' : undefined })),
      actions: [{ kind: 'go', href: '#/invoices', label: 'Open invoices to send reminders' }],
    };
  }

  if (/\b(bill|bills|bayarin|payable|payables|due|supplier|suppliers)\b/.test(t)) {
    const open = s.bills.filter((b) => billBalance(b) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    if (!open.length) return { mood: 'cheer', text: 'No unpaid bills. Nice!' };
    return {
      mood: 'think',
      text: `You have ${open.length} unpaid bill${open.length > 1 ? 's' : ''}, ${php(open.reduce((a, b) => a + billBalance(b), 0))} in all:`,
      lines: open.slice(0, 6).map((b) => ({ label: `${supplierName(s, b.supplierId)} · due ${b.dueDate}`, value: php(billBalance(b)), tone: billStatus(b, today) === 'overdue' ? 'bad' : b.dueDate <= addDays(today, 7) ? 'warn' : undefined })),
      actions: [{ kind: 'go', href: '#/bills', label: 'Open bills' }],
    };
  }

  if (/\b(stock|inventory|paninda|restock|low)\b/.test(t)) {
    if (!s.products.length) return { mood: 'think', text: 'You have no products yet. Add them in Inventory and I can warn you before you run out.', actions: [{ kind: 'tour', tour: 'inventory', label: 'Show me how' }] };
    const low = lowStock(s.products);
    if (!low.length) return { mood: 'happy', text: 'Stock looks fine. Nothing is below its reorder level.' };
    return { mood: 'wow', text: `${low.length} item${low.length > 1 ? 's are' : ' is'} running low:`, lines: low.slice(0, 6).map((pr) => ({ label: pr.name, value: `${pr.stock} ${pr.unit} left`, tone: pr.stock <= 0 ? 'bad' : 'warn' })), actions: [{ kind: 'go', href: '#/inventory', label: 'Open inventory' }] };
  }

  if (/\b(budget|budgets)\b/.test(t)) {
    const st = budgetStatus(s.budgets, s.entries, today);
    if (!st.length) return { mood: 'think', text: 'No budgets yet. A budget warns you before a category goes over.', actions: [{ kind: 'tour', tour: 'budgets', label: 'Show me budgets' }] };
    return { mood: 'think', text: 'Budgets this month:', lines: st.map((b) => ({ label: b.budget.category, value: `${php(b.spent)} of ${php(b.budget.limit)}`, tone: b.state === 'over' ? 'bad' : b.state === 'near' ? 'warn' : 'good' })) };
  }

  if (/\b(credit|score|loan|loans|borrow|pautang|qualify)\b/.test(t)) {
    const r = scoreBusiness(s.profile, s.entries);
    return {
      mood: r.score >= 650 ? 'cheer' : 'think',
      text: r.limitedData ? `Your score is ${r.score} (${r.grade}), but I only have ${r.monthsOfRecords} month(s) of records. Keep recording daily and it gets stronger.` : `Your Centimo credit score is ${r.score}, ${r.grade}.`,
      lines: [{ label: 'Average monthly sales', value: php(r.avgMonthlySales) }, { label: 'Average monthly profit', value: php(r.avgMonthlyNet) }, { label: 'Loan payment you can afford', value: `${php(r.affordableMonthlyPayment)} / month` }],
      actions: [{ kind: 'go', href: '#/credit', label: 'See what raises it' }],
    };
  }

  if (/\b(tax|taxes|bir|vat|percentage tax)\b/.test(t)) {
    const d = parse(today), q0 = new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1);
    const qp = { from: iso(q0), to: today, label: 'this quarter' };
    const sales = sum(s.entries.filter((e) => e.type === 'sale' && within(e, qp)));
    return {
      mood: 'think',
      text: `Rough estimate only: at the ${Math.round(PERCENTAGE_TAX_RATE * 100)}% percentage tax for non-VAT businesses, this quarter's ${php(sales)} in sales means about ${php(sales * PERCENTAGE_TAX_RATE)}. The Tax page has the exact forms and deadlines.`,
      actions: [{ kind: 'go', href: '#/tax', label: 'Open Tax' }, { kind: 'tour', tour: 'tax', label: 'Teach me taxes' }],
    };
  }

  if (/\b(scam|scams|alert|alerts|security|fraud|safe|bantay)\b/.test(t)) {
    const unread = s.alerts.filter((a) => !a.read);
    return unread.length
      ? { mood: 'wow', text: `${unread.length} scam alert${unread.length > 1 ? 's' : ''} to read. Never share your PIN or OTP, even with "Centimo".`, actions: [{ kind: 'go', href: '#/security', label: 'Open Bantay' }] }
      : { mood: 'cheer', text: 'All clear. No unread scam alerts. You can paste a suspicious text or link in Bantay to check it.', actions: [{ kind: 'go', href: '#/security', label: 'Check a message' }] };
  }

  if (/\b(recent|latest|last|transactions|entries|history)\b/.test(t)) {
    const last = [...s.entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    if (!last.length) return { mood: 'think', text: 'Nothing recorded yet. Tell me a sale, like "sold 500 cash".' };
    return { mood: 'happy', text: 'Your latest records:', lines: last.map((e) => ({ label: `${e.date} · ${e.category}`, value: `${e.type === 'expense' ? '−' : '+'}${php(e.amount)}`, tone: e.type === 'sale' ? 'good' : undefined })), chips: ['Undo'] };
  }

  if (/\b(cash|money|pera|kwarta|balance)\b/.test(t)) {
    const es = s.entries.filter((e) => within(e, p));
    const flow = (m: Entry['method']) => sum(es.filter((e) => e.method === m && e.type === 'sale')) - sum(es.filter((e) => e.method === m && e.type === 'expense'));
    return { mood: 'think', text: `Money in minus money out ${p.label}, by where it moved:`, lines: [{ label: 'Cash', value: php(flow('cash')) }, { label: 'E-wallet', value: php(flow('ewallet')) }, { label: 'Bank', value: php(flow('bank')) }] };
  }

  const page = PAGES.find(([re]) => re.test(t));
  if (page) return { mood: 'happy', text: `Want to open ${page[2]}?`, actions: [{ kind: 'go', href: page[1], label: `Open ${page[2]}` }] };

  if (hasAmount) return { mood: 'think', text: 'Is that a sale or an expense? Say it like "sold 500 gcash" or "gastos 500 rent".', chips: ['Sold ' + (t.match(/\d[\d,]*/)?.[0] ?? '500') + ' cash', 'Gastos ' + (t.match(/\d[\d,]*/)?.[0] ?? '500') + ' supplies'] };

  return { mood: 'think', text: "I didn't catch that yet. I'm still learning! Try one of these:", chips: STARTER_CHIPS };
}
