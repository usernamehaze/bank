import { budgetStatus } from './budgets';
/**
 * Accounting features: bills (accounts payable), recurring transactions, bank feed + rules,
 * chart of accounts, global search and the setup checklist.
 */
import { expectedCash } from './books';
import type { AppState, BankRule, BankTxn, Bill, Entry, RecurringFrequency, RecurringTxn } from './types';
import { aging, daysBetween, invoiceBalance, invoiceStatus } from './invoices';
import { inventoryValue, lowStock } from './inventory';
import { loansPayable } from './statements';
import { EXPENSE_CATS, SALE_CATS } from './categories';

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- Bills (accounts payable) ----------
export const billTotal = (b: Bill) => b.items.reduce((a, i) => a + i.qty * i.price, 0);
export const billPaid = (b: Bill) => b.payments.reduce((a, p) => a + p.amount, 0);
export const billBalance = (b: Bill) => Math.max(0, round2(billTotal(b) - billPaid(b)));
export type BillStatus = 'paid' | 'partial' | 'overdue' | 'due';
export function billStatus(b: Bill, today: string): BillStatus {
  if (billBalance(b) <= 0) return 'paid';
  if (today > b.dueDate) return 'overdue';
  return billPaid(b) > 0 ? 'partial' : 'due';
}
export function payablesSummary(bills: Bill[], today: string) {
  let unpaid = 0, overdue = 0, dueSoon = 0, overdueCount = 0;
  for (const b of bills) {
    const bal = billBalance(b);
    if (bal <= 0) continue;
    unpaid += bal;
    if (today > b.dueDate) { overdue += bal; overdueCount++; } else if (daysBetween(today, b.dueDate) <= 7) dueSoon += bal;
  }
  return { unpaid, overdue, dueSoon, overdueCount };
}
export const accountsPayable = (bills: Bill[]) => bills.reduce((a, b) => a + billBalance(b), 0);

// ---------- Recurring transactions ----------
export function advanceDate(date: string, f: RecurringFrequency): string {
  const d = new Date(date + 'T00:00:00Z');
  const day = d.getUTCDate();
  if (f === 'weekly') d.setUTCDate(day + 7);
  else {
    const months = f === 'monthly' ? 1 : f === 'quarterly' ? 3 : 12;
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + months);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
  }
  return d.toISOString().slice(0, 10);
}

/** Create the entries for every active template that has come due, and move each template's next date forward. */
export function postDueRecurring(templates: RecurringTxn[], today: string): { entries: Entry[]; templates: RecurringTxn[] } {
  const entries: Entry[] = [];
  const updated = templates.map((t) => {
    if (!t.active) return t;
    let next = t.nextDate;
    let guard = 0;
    while (next <= today && guard++ < 60) {
      entries.push({ id: `rec-${t.id}-${next}`, date: next, type: t.type, amount: t.amount, category: t.category, method: t.method, note: `${t.name} (recurring)`, ref: t.id });
      next = advanceDate(next, t.frequency);
    }
    return next === t.nextDate ? t : { ...t, nextDate: next };
  });
  return { entries, templates: updated };
}

// ---------- Bank feed ----------
export function suggestCategory(txn: Pick<BankTxn, 'description' | 'amount'>, rules: BankRule[]): string | undefined {
  const d = txn.description.toLowerCase();
  const rule = rules.find((r) => r.contains.trim() && d.includes(r.contains.toLowerCase()) && (r.direction === 'any' || (r.direction === 'in') === txn.amount > 0));
  return rule?.category;
}

/** Parse a simple bank/e-wallet CSV export: date, description, amount (or separate debit/credit columns). */
export function parseStatementCsv(text: string, account: BankTxn['account']): BankTxn[] {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(splitCsv);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.toLowerCase());
  const hasHeader = head.some((h) => /date|desc|amount|debit|credit/.test(h));
  const idx = (re: RegExp, fallback: number) => (hasHeader ? head.findIndex((h) => re.test(h)) : fallback);
  const iDate = idx(/date/, 0), iDesc = idx(/desc|details|particular|narration|memo/, 1), iAmt = idx(/^amount|amount$/, 2);
  const iDebit = idx(/debit|withdraw|out/, -1), iCredit = idx(/credit|deposit|in$/, -1);
  const num = (s?: string) => Number((s ?? '').replace(/[^0-9.\-]/g, '')) || 0;
  return rows.slice(hasHeader ? 1 : 0).flatMap((r, k) => {
    const date = normalizeDate(r[iDate]);
    if (!date) return [];
    const amount = iAmt >= 0 && r[iAmt] !== undefined && r[iAmt] !== '' ? num(r[iAmt]) : num(r[iCredit]) - num(r[iDebit]);
    if (!amount) return [];
    return [{ id: `imp-${Date.now().toString(36)}-${k}`, date, description: (r[iDesc] ?? '').slice(0, 120) || 'Imported transaction', amount, account, status: 'review' as const }];
  });
}
function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
function normalizeDate(s?: string): string | null {
  if (!s) return null;
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmy) {
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    // PH bank exports are usually MM/DD/YYYY.
    return `${y}-${dmy[1].padStart(2, '0')}-${dmy[2].padStart(2, '0')}`;
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
}

// ---------- Chart of accounts ----------
export type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Cost of sales' | 'Expense';
export interface Account { code: string; name: string; type: AccountType; detail: string; balance: number }

export function chartOfAccounts(state: AppState, today: string): Account[] {
  const year = today.slice(0, 4);
  const ytd = state.entries.filter((e) => e.date.startsWith(year));
  const sum = (type: Entry['type'], cat: string) => ytd.filter((e) => e.type === type && e.category === cat).reduce((a, e) => a + e.amount, 0);
  const receivables = state.invoices.reduce((a, i) => a + invoiceBalance(i), 0);
  const savings = state.fund.contributions.reduce((a, c) => a + c.amount, 0);
  const ap = accountsPayable(state.bills);
  const loans = loansPayable(state);
  const assets: Account[] = [
    { code: '1000', name: 'Cash on hand', type: 'Asset', detail: state.ui?.cashCount && !state.ui.cashCount.estimated ? `Counted ${state.ui.cashCount.date}, plus cash sales, minus cash spent since` : 'Cash drawer: starting amount, plus cash sales, minus cash spent', balance: expectedCash(state) },
    { code: '1010', name: 'Bank & e-wallet', type: 'Asset', detail: 'Bank and e-wallet balances', balance: state.accountBalance },
    { code: '1020', name: 'Emergency fund', type: 'Asset', detail: 'Savings set aside', balance: savings },
    { code: '1100', name: 'Accounts receivable', type: 'Asset', detail: 'Unpaid invoices and utang', balance: receivables },
    { code: '1200', name: 'Inventory', type: 'Asset', detail: 'Stock at cost', balance: inventoryValue(state.products) },
    { code: '1500', name: 'Equipment', type: 'Asset', detail: 'Freezer, shelves, tools', balance: state.profile.equipmentValue },
  ];
  const liabilities: Account[] = [
    { code: '2000', name: 'Accounts payable', type: 'Liability', detail: 'Unpaid supplier bills', balance: ap },
    { code: '2100', name: 'Loans payable', type: 'Liability', detail: 'Outstanding loan principal', balance: loans },
  ];
  const totalA = assets.reduce((a, x) => a + x.balance, 0);
  const totalL = liabilities.reduce((a, x) => a + x.balance, 0);
  const equity: Account[] = [{ code: '3000', name: "Owner's equity", type: 'Equity', detail: 'Assets minus liabilities', balance: totalA - totalL }];
  const extraSale = [...new Set(ytd.filter((e) => e.type === 'sale' && !SALE_CATS.includes(e.category)).map((e) => e.category))];
  const extraExp = [...new Set(ytd.filter((e) => e.type === 'expense' && !EXPENSE_CATS.includes(e.category)).map((e) => e.category))];
  const income = [...SALE_CATS, ...extraSale].map((c, i) => ({ code: String(4000 + i * 10), name: c, type: 'Income' as const, detail: `Income this year`, balance: sum('sale', c) }));
  const expenses = [...EXPENSE_CATS, ...extraExp].map((c, i) => ({
    code: String((c === 'Inventory / restock' ? 5000 : 6000) + i * 10), name: c,
    type: (c === 'Inventory / restock' ? 'Cost of sales' : 'Expense') as AccountType,
    detail: c === 'Equipment' ? 'Purchases (capitalised on the balance sheet)' : c === 'Loan payment' ? 'Principal + interest paid' : 'Spent this year', balance: sum('expense', c),
  }));
  return [...assets, ...liabilities, ...equity, ...income, ...expenses];
}

// ---------- Global search ----------
export interface SearchResult { kind: 'Page' | 'Customer' | 'Supplier' | 'Invoice' | 'Bill' | 'Product' | 'Transaction'; label: string; sub: string; href: string }

export function searchAll(state: AppState, query: string, pages: { id: string; label: string; blurb: string }[], limit = 12): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const has = (...xs: (string | number | undefined)[]) => xs.some((x) => x !== undefined && String(x).toLowerCase().includes(q));
  const out: SearchResult[] = [];
  pages.filter((p) => has(p.label, p.blurb)).forEach((p) => out.push({ kind: 'Page', label: p.label, sub: p.blurb, href: `#/${p.id}` }));
  state.customers.filter((c) => has(c.name, c.phone)).forEach((c) => out.push({ kind: 'Customer', label: c.name, sub: c.phone ?? 'Customer', href: '#/invoices' }));
  state.suppliers.filter((v) => has(v.name, v.phone)).forEach((v) => out.push({ kind: 'Supplier', label: v.name, sub: v.phone ?? 'Supplier', href: '#/bills' }));
  state.invoices.filter((i) => has(i.number, state.customers.find((c) => c.id === i.customerId)?.name, ...i.items.map((x) => x.description)))
    .forEach((i) => out.push({ kind: 'Invoice', label: i.number, sub: `${state.customers.find((c) => c.id === i.customerId)?.name ?? ''} · due ${i.dueDate}`, href: '#/invoices' }));
  state.bills.filter((b) => has(b.number, state.suppliers.find((v) => v.id === b.supplierId)?.name, ...b.items.map((x) => x.description)))
    .forEach((b) => out.push({ kind: 'Bill', label: b.number, sub: `${state.suppliers.find((v) => v.id === b.supplierId)?.name ?? ''} · due ${b.dueDate}`, href: '#/bills' }));
  state.products.filter((p) => has(p.name, p.category, p.sku)).forEach((p) => out.push({ kind: 'Product', label: p.name, sub: `${p.stock} ${p.unit} in stock`, href: '#/inventory' }));
  const amount = Number(q.replace(/[^0-9.]/g, ''));
  state.entries
    .filter((e) => has(e.note, e.category, e.ref) || (amount > 0 && Math.abs(e.amount - amount) < 0.5))
    .slice(-30).reverse()
    .forEach((e) => out.push({ kind: 'Transaction', label: `${e.type === 'sale' ? 'Sale' : 'Expense'} · ${e.category}`, sub: `${e.date}${e.note ? ' · ' + e.note : ''} · ${e.amount.toLocaleString('en')}`, href: '#/books' }));
  return out.slice(0, limit);
}

// ---------- Setup checklist & ongoing tasks ----------
export interface Task { id: string; label: string; done: boolean; href: string }
export interface TaskGroup { id: string; title: string; tasks: Task[] }

export function setupTasks(state: AppState): TaskGroup[] {
  const p = state.profile;
  return [
    { id: 'basics', title: 'Basics & settings', tasks: [
      { id: 'profile', label: 'Add your business details', done: Boolean(p.businessName && p.owner && p.industry), href: '#/setup' },
      { id: 'tax', label: 'Add your tax ID and tax setup', done: Boolean(state.tax.tin?.trim()), href: '#/tax' },
      { id: 'security', label: 'Turn on device security alerts', done: typeof Notification !== 'undefined' && Notification.permission === 'granted', href: '#/security' },
    ] },
    { id: 'accounting', title: 'Accounting', tasks: [
      { id: 'bank', label: 'Review bank & e-wallet transactions', done: state.bankFeed.length > 0 && !state.bankFeed.some((t) => t.status === 'review'), href: '#/banking' },
      { id: 'rules', label: 'Create a bank rule', done: state.bankRules.length > 0, href: '#/banking' },
      { id: 'recurring', label: 'Set up a recurring transaction', done: state.recurring.some((r) => r.active), href: '#/recurring' },
    ] },
    { id: 'expenses', title: 'Expenses & bills', tasks: [
      { id: 'supplier', label: 'Add a supplier', done: state.suppliers.length > 0, href: '#/bills' },
      { id: 'bill', label: 'Record a bill', done: state.bills.length > 0, href: '#/bills' },
      { id: 'receipt', label: 'Scan a receipt', done: state.entries.some((e) => e.vat !== undefined || (e.note ?? '').startsWith('Receipt')), href: '#/books' },
    ] },
    { id: 'sales', title: 'Sales & get paid', tasks: [
      { id: 'payment', label: 'Add how customers pay you', done: Boolean(state.payment.gcash || state.payment.maya || state.payment.bank), href: '#/invoices' },
      { id: 'product', label: 'Add a product', done: state.products.length > 0, href: '#/inventory' },
      { id: 'invoice', label: 'Send an invoice', done: state.invoices.length > 0, href: '#/invoices' },
    ] },
  ];
}

export interface OngoingTask { id: string; label: string; detail: string; href: string; severity: 'critical' | 'warning' | 'info' }

export function ongoingTasks(state: AppState, today: string, returnsToFile: number, overdueReturns: number): OngoingTask[] {
  const out: OngoingTask[] = [];
  const overdueInv = state.invoices.filter((i) => invoiceStatus(i, today) === 'overdue');
  if (overdueInv.length) out.push({ id: 'inv', label: `${overdueInv.length} overdue invoice(s) & utang`, detail: 'Send a reminder', href: '#/invoices', severity: 'warning' });
  const ap = payablesSummary(state.bills, today);
  if (ap.overdueCount) out.push({ id: 'bills', label: `${ap.overdueCount} overdue bill(s)`, detail: 'Pay your suppliers', href: '#/bills', severity: 'warning' });
  const review = state.bankFeed.filter((t) => t.status === 'review').length;
  if (review) out.push({ id: 'bank', label: `${review} bank transaction(s) to review`, detail: 'Categorise and add to your books', href: '#/banking', severity: 'info' });
  if (returnsToFile) out.push({ id: 'tax', label: `${returnsToFile} tax return(s) to file`, detail: overdueReturns ? `${overdueReturns} overdue` : 'Prepared for you', href: '#/filing', severity: overdueReturns ? 'critical' : 'warning' });
  const low = lowStock(state.products).length;
  if (low) out.push({ id: 'stock', label: `${low} item(s) low on stock`, detail: 'Restock soon', href: '#/inventory', severity: 'info' });
  const alerts = state.alerts.filter((a) => !a.read);
  if (alerts.length) out.push({ id: 'sec', label: `${alerts.length} security alert(s)`, detail: 'Review in Security Center', href: '#/security', severity: alerts.some((a) => a.severity === 'critical') ? 'critical' : 'warning' });
  const a = aging(state.invoices, today);
  const budgets = budgetStatus(state.budgets ?? [], state.entries, today).filter((b) => b.state !== 'ok');
  if (budgets.length) {
    const over = budgets.filter((b) => b.state === 'over');
    out.push({ id: 'budget', label: over.length ? `${over.length} budget(s) over the limit` : `${budgets.length} budget(s) almost used up`, detail: budgets.map((b) => b.budget.category).slice(0, 3).join(', '), href: '#/budgets', severity: over.length ? 'warning' : 'info' });
  }
  if (a.d60plus > 0) out.push({ id: 'aging', label: 'Utang over 60 days late', detail: 'Consider a payment plan', href: '#/invoices', severity: 'info' });
  return out;
}
