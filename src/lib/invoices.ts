import type { Customer, Invoice, PaymentSettings } from './types';
import { php } from './format';

export type InvoiceStatus = 'paid' | 'partial' | 'overdue' | 'due' | 'void';

export const invoiceTotal = (inv: Invoice) => inv.items.reduce((a, i) => a + i.qty * i.price, 0);
export const invoicePaid = (inv: Invoice) => inv.payments.reduce((a, p) => a + p.amount, 0);
export const invoiceBalance = (inv: Invoice) => (inv.voided ? 0 : Math.max(0, round2(invoiceTotal(inv) - invoicePaid(inv))));

const round2 = (n: number) => Math.round(n * 100) / 100;

export const daysBetween = (from: string, to: string) =>
  Math.round((new Date(to + 'T00:00:00').getTime() - new Date(from + 'T00:00:00').getTime()) / 86_400_000);

export function invoiceStatus(inv: Invoice, today: string): InvoiceStatus {
  if (inv.voided) return 'void';
  const bal = invoiceBalance(inv);
  if (bal <= 0) return 'paid';
  if (inv.dueDate < today) return 'overdue';
  return invoicePaid(inv) > 0 ? 'partial' : 'due';
}

export interface Aging {
  current: number;
  d1_30: number;
  d31_60: number;
  d60plus: number;
  total: number;
}

/** Accounts-receivable aging: unpaid balances bucketed by days past due. */
export function aging(invoices: Invoice[], today: string): Aging {
  const a: Aging = { current: 0, d1_30: 0, d31_60: 0, d60plus: 0, total: 0 };
  for (const inv of invoices) {
    const bal = invoiceBalance(inv);
    if (bal <= 0) continue;
    const late = daysBetween(inv.dueDate, today);
    if (late <= 0) a.current += bal;
    else if (late <= 30) a.d1_30 += bal;
    else if (late <= 60) a.d31_60 += bal;
    else a.d60plus += bal;
    a.total += bal;
  }
  return a;
}

export interface CustomerBalance {
  customer: Customer;
  balance: number;
  openCount: number;
  oldestDue?: string;
  daysLate: number;
}

/** The "utang list": every customer who still owes money, most overdue first. */
export function customerBalances(customers: Customer[], invoices: Invoice[], today: string): CustomerBalance[] {
  return customers
    .map((customer) => {
      const open = invoices.filter((i) => i.customerId === customer.id && invoiceBalance(i) > 0);
      const oldestDue = open.map((i) => i.dueDate).sort()[0];
      return {
        customer,
        balance: open.reduce((a, i) => a + invoiceBalance(i), 0),
        openCount: open.length,
        oldestDue,
        daysLate: oldestDue ? Math.max(0, daysBetween(oldestDue, today)) : 0,
      };
    })
    .filter((c) => c.balance > 0)
    .sort((a, b) => b.daysLate - a.daysLate || b.balance - a.balance);
}

export function nextInvoiceNumber(invoices: Invoice[], kind: Invoice['kind']): string {
  const prefix = kind === 'utang' ? 'UT' : 'INV';
  const max = invoices
    .filter((i) => i.number.startsWith(prefix + '-'))
    .reduce((m, i) => Math.max(m, Number(i.number.split('-')[1]) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

/* ---------- Shareable payment link ---------- */

export interface PayLinkData {
  b: string; // business name
  n: string; // invoice number
  a: number; // amount due
  d: string; // due date
  c: string; // customer name
  i: [string, number, number][]; // items: description, qty, price
  g?: string; // GCash
  m?: string; // Maya
  k?: string; // bank
}

const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

export function encodePayLink(d: PayLinkData): string {
  return toB64(JSON.stringify(d));
}

export function decodePayLink(token: string): PayLinkData | null {
  try {
    const d = JSON.parse(fromB64(token)) as PayLinkData;
    return typeof d.a === 'number' && typeof d.n === 'string' ? d : null;
  } catch {
    return null;
  }
}

export function payLinkData(inv: Invoice, businessName: string, customerName: string, pay: PaymentSettings): PayLinkData {
  return {
    b: businessName,
    n: inv.number,
    a: invoiceBalance(inv),
    d: inv.dueDate,
    c: customerName,
    i: inv.items.slice(0, 20).map((x) => [x.description, x.qty, x.price]),
    g: pay.gcash || undefined,
    m: pay.maya || undefined,
    k: pay.bank || undefined,
  };
}

export type ReminderLang = 'en' | 'tl' | 'hil';

/** Polite payment reminder text. Deliberately link-free so it can't be mistaken for phishing. */
export function reminderText(lang: ReminderLang, o: { customer: string; business: string; amount: number; number: string; dueDate: string; overdue: boolean; payTo?: string }): string {
  const amt = php(o.amount);
  const pay = o.payTo ? ` ${{ en: 'You can pay via', tl: 'Puwede kang magbayad sa', hil: 'Pwede ka magbayad paagi sa' }[lang]} ${o.payTo}.` : '';
  const thanks = { en: 'Thank you!', tl: 'Salamat po!', hil: 'Salamat gid!' }[lang];
  if (lang === 'tl')
    return `Hi ${o.customer}, paalala lang po mula sa ${o.business}: ang balanse ninyo na ${amt} (${o.number}) ay ${o.overdue ? 'lampas na sa due date na' : 'due sa'} ${o.dueDate}.${pay} ${thanks}`;
  if (lang === 'hil')
    return `Hi ${o.customer}, pahanumdom lang halin sa ${o.business}: ang balanse ninyo nga ${amt} (${o.number}) ${o.overdue ? 'lampas na sa due date nga' : 'due sa'} ${o.dueDate}.${pay} ${thanks}`;
  return `Hi ${o.customer}, a friendly reminder from ${o.business}: your balance of ${amt} (${o.number}) ${o.overdue ? 'was due on' : 'is due on'} ${o.dueDate}.${pay} ${thanks}`;
}
