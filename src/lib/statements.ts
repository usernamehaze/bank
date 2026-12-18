/**
 * Simplified financial statements for a micro business (cash basis), suitable for loan applications.
 */
import { expectedCash } from './books';
import type { AppState, Entry } from './types';
import { amortization } from './finance';
import { invoiceBalance } from './invoices';

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;

export const COST_OF_SALES_CATEGORIES = ['Inventory / restock'];
export const INVESTING_CATEGORIES = ['Equipment'];
export const FINANCING_CATEGORIES = ['Loan payment'];

export interface Line {
  label: string;
  amount: number;
}

export interface ProfitLoss {
  revenue: Line[];
  totalRevenue: number;
  costOfSales: number;
  grossProfit: number;
  expenses: Line[];
  totalExpenses: number;
  netIncome: number;
  grossMargin: number;
  netMargin: number;
}

const groupBy = (entries: Entry[]) => {
  const m = new Map<string, number>();
  entries.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
  return [...m.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
};

export function profitLoss(entries: Entry[], from: string, to: string): ProfitLoss {
  const period = entries.filter((e) => inRange(e.date, from, to));
  const sales = period.filter((e) => e.type === 'sale');
  const exp = period.filter((e) => e.type === 'expense' && !INVESTING_CATEGORIES.includes(e.category) && !FINANCING_CATEGORIES.includes(e.category));
  const revenue = groupBy(sales);
  const totalRevenue = revenue.reduce((a, l) => a + l.amount, 0);
  const costOfSales = exp.filter((e) => COST_OF_SALES_CATEGORIES.includes(e.category)).reduce((a, e) => a + e.amount, 0);
  const expenses = groupBy(exp.filter((e) => !COST_OF_SALES_CATEGORIES.includes(e.category)));
  const totalExpenses = expenses.reduce((a, l) => a + l.amount, 0);
  const grossProfit = totalRevenue - costOfSales;
  const netIncome = grossProfit - totalExpenses;
  return {
    revenue, totalRevenue, costOfSales, grossProfit, expenses, totalExpenses, netIncome,
    grossMargin: totalRevenue ? grossProfit / totalRevenue : 0,
    netMargin: totalRevenue ? netIncome / totalRevenue : 0,
  };
}

/** Outstanding principal on the owner's own disbursed loans. */
export function loansPayable(state: AppState): number {
  return state.loans
    .filter((l) => l.status === 'disbursed' && l.applicant === state.profile.owner)
    .reduce((a, l) => {
      const rows = amortization(l.amount, l.annualRate, l.termMonths);
      return a + (l.paymentsMade === 0 ? l.amount : rows[Math.min(l.paymentsMade, rows.length) - 1]?.balance ?? 0);
    }, 0);
}

export interface BalanceSheet {
  assets: Line[];
  totalAssets: number;
  liabilities: Line[];
  totalLiabilities: number;
  equity: number;
}

export function balanceSheet(state: AppState): BalanceSheet {
  const receivables = state.invoices.reduce((a, i) => a + invoiceBalance(i), 0);
  const inventory = state.products.reduce((a, p) => a + Math.max(0, p.stock) * p.cost, 0);
  const savings = state.fund.contributions.reduce((a, c) => a + c.amount, 0);
  const assets: Line[] = [
    { label: 'Cash on hand', amount: expectedCash(state) },
    { label: 'Cash in bank / e-wallet', amount: state.accountBalance },
    { label: 'Emergency fund savings', amount: savings },
    { label: 'Accounts receivable (utang & invoices)', amount: receivables },
    { label: 'Inventory (at cost)', amount: inventory },
    { label: 'Equipment', amount: state.profile.equipmentValue },
  ];
  const payable = state.bills.reduce((a, b) => a + Math.max(0, b.items.reduce((x, i) => x + i.qty * i.price, 0) - b.payments.reduce((x, p) => x + p.amount, 0)), 0);
  const liabilities: Line[] = [
    { label: 'Accounts payable (supplier bills)', amount: payable },
    { label: 'Loans payable', amount: loansPayable(state) },
  ];
  const totalAssets = assets.reduce((a, l) => a + l.amount, 0);
  const totalLiabilities = liabilities.reduce((a, l) => a + l.amount, 0);
  return { assets, totalAssets, liabilities, totalLiabilities, equity: totalAssets - totalLiabilities };
}

export interface CashFlow {
  operatingIn: number;
  operatingOut: number;
  operating: number;
  investing: number;
  financingIn: number;
  financingOut: number;
  financing: number;
  netChange: number;
}

export function cashFlow(state: AppState, from: string, to: string): CashFlow {
  const period = state.entries.filter((e) => inRange(e.date, from, to));
  const operatingIn = period.filter((e) => e.type === 'sale').reduce((a, e) => a + e.amount, 0);
  const operatingOut = period
    .filter((e) => e.type === 'expense' && !INVESTING_CATEGORIES.includes(e.category) && !FINANCING_CATEGORIES.includes(e.category))
    .reduce((a, e) => a + e.amount, 0);
  const investing = -period.filter((e) => e.type === 'expense' && INVESTING_CATEGORIES.includes(e.category)).reduce((a, e) => a + e.amount, 0);
  const financingIn = state.loans
    .filter((l) => l.applicant === state.profile.owner && l.disbursedAt && inRange(l.disbursedAt, from, to))
    .reduce((a, l) => a + l.amount, 0);
  const financingOut = period.filter((e) => e.type === 'expense' && FINANCING_CATEGORIES.includes(e.category)).reduce((a, e) => a + e.amount, 0);
  const operating = operatingIn - operatingOut;
  const financing = financingIn - financingOut;
  return { operatingIn, operatingOut, operating, investing, financingIn, financingOut, financing, netChange: operating + investing + financing };
}
