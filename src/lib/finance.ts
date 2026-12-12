import type { Entry } from './types';
import { monthKey } from './format';

export interface MonthSummary {
  month: string;
  sales: number;
  expenses: number;
  net: number;
  digitalSales: number;
  entryDays: number;
}

/** Group bookkeeping entries by month (sorted oldest → newest). */
export function monthlySummaries(entries: Entry[]): MonthSummary[] {
  const map = new Map<string, MonthSummary & { days: Set<string> }>();
  for (const e of entries) {
    const k = monthKey(e.date);
    let m = map.get(k);
    if (!m) {
      m = { month: k, sales: 0, expenses: 0, net: 0, digitalSales: 0, entryDays: 0, days: new Set() };
      map.set(k, m);
    }
    if (e.type === 'sale') {
      m.sales += e.amount;
      if (e.method !== 'cash') m.digitalSales += e.amount;
    } else {
      m.expenses += e.amount;
    }
    m.days.add(e.date);
  }
  return [...map.values()]
    .map(({ days, ...m }) => ({ ...m, net: m.sales - m.expenses, entryDays: days.size }))
    .sort((a, b) => a.month.localeCompare(b.month));
}

/** Monthly payment for a diminishing-balance (amortized) loan. */
export function monthlyPayment(principal: number, annualRate: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export interface AmortRow {
  n: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export function amortization(principal: number, annualRate: number, months: number): AmortRow[] {
  const pay = monthlyPayment(principal, annualRate, months);
  const r = annualRate / 12;
  const rows: AmortRow[] = [];
  let bal = principal;
  for (let n = 1; n <= months; n++) {
    const interest = bal * r;
    const princ = Math.min(bal, pay - interest);
    bal = Math.max(0, bal - princ);
    rows.push({ n, payment: pay, interest, principal: princ, balance: bal });
  }
  return rows;
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export const stdev = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

/** Least-squares slope of ys over index 0..n-1. */
export function slope(ys: number[]): number {
  const n = ys.length;
  if (n < 2) return 0;
  const xm = (n - 1) / 2;
  const ym = mean(ys);
  let num = 0;
  let den = 0;
  ys.forEach((y, i) => {
    num += (i - xm) * (y - ym);
    den += (i - xm) ** 2;
  });
  return den === 0 ? 0 : num / den;
}
