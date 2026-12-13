import type { AppState, Entry } from './types';
import { billStatus, billTotal } from './accounting';
import { invoiceStatus, invoiceTotal } from './invoices';

const METHOD: Record<string, string> = { cash: 'Cash', ewallet: 'E-wallet', bank: 'Bank transfer' };

export type ActivityKind = 'sale' | 'expense' | 'bill' | 'invoice';
export type ActivityStatus = 'Completed' | 'Pending' | 'Overdue';
export interface Activity { id: string; date: string; kind: ActivityKind; name: string; detail: string; amount: number; status: ActivityStatus; href: string }

/** Everything that happened in the business, newest first, in one list. */
export function recentActivity(state: AppState, today: string): Activity[] {
  const cust = new Map(state.customers.map((c) => [c.id, c.name]));
  const sup = new Map(state.suppliers.map((s) => [s.id, s.name]));
  const fromEntry = (e: Entry): Activity => ({
    id: e.id, date: e.date, kind: e.type, name: e.note || e.category, detail: e.note ? e.category : METHOD[e.method] ?? e.method, amount: e.type === 'sale' ? e.amount : -e.amount, status: 'Completed', href: '#/books',
  });
  const bills: Activity[] = state.bills.map((b) => {
    const s = billStatus(b, today);
    return { id: b.id, date: b.date, kind: 'bill', name: sup.get(b.supplierId) ?? 'Supplier', detail: `Bill ${b.number} · due ${b.dueDate}`, amount: -billTotal(b), status: s === 'paid' ? 'Completed' : s === 'overdue' ? 'Overdue' : 'Pending', href: '#/bills' };
  });
  const invoices: Activity[] = state.invoices.filter((i) => !i.voided).map((i) => {
    const s = invoiceStatus(i, today);
    return { id: i.id, date: i.date, kind: 'invoice', name: cust.get(i.customerId) ?? 'Customer', detail: `${i.kind === 'utang' ? 'Utang' : 'Invoice'} ${i.number} · due ${i.dueDate}`, amount: invoiceTotal(i), status: s === 'paid' ? 'Completed' : s === 'overdue' ? 'Overdue' : 'Pending', href: '#/invoices' };
  });
  return [...state.entries.filter((e) => !e.ref || !state.invoices.some((i) => i.id === e.ref)).map(fromEntry), ...bills, ...invoices]
    .filter((a) => a.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export interface FlowBucket { key: string; label: string; range: string; moneyIn: number; moneyOut: number }

const addDays = (d: string, n: number) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const fmtDay = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Money in and out per week (last `n` weeks, Monday-start) or per month (last `n` months). */
export function cashFlowBuckets(entries: Entry[], today: string, mode: 'weekly' | 'monthly', n: number): FlowBucket[] {
  const out: FlowBucket[] = [];
  if (mode === 'monthly') {
    const [y, m] = today.split('-').map(Number);
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 1));
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      out.push({ key, label, range: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), moneyIn: 0, moneyOut: 0 });
    }
    for (const e of entries) {
      const b = out.find((x) => e.date.startsWith(x.key));
      if (b) e.type === 'sale' ? (b.moneyIn += e.amount) : (b.moneyOut += e.amount);
    }
    return out;
  }
  const dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = Monday
  const thisMonday = addDays(today, -dow);
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(thisMonday, -7 * i);
    const end = addDays(start, 6);
    out.push({ key: start, label: fmtDay(start), range: `${fmtDay(start)} – ${fmtDay(end)}`, moneyIn: 0, moneyOut: 0 });
  }
  for (const e of entries) {
    const b = out.find((x) => e.date >= x.key && e.date <= addDays(x.key, 6));
    if (b) e.type === 'sale' ? (b.moneyIn += e.amount) : (b.moneyOut += e.amount);
  }
  return out;
}
