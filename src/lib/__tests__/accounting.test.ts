import { describe, expect, it } from 'vitest';
import {
  accountsPayable, advanceDate, billBalance, billStatus, chartOfAccounts, ongoingTasks, parseStatementCsv, payablesSummary, postDueRecurring, searchAll, setupTasks, suggestCategory,
} from '../accounting';
import { emptyState, seedState } from '../seed';
import { balanceSheet } from '../statements';
import type { Bill, RecurringTxn } from '../types';

const bill = (p: Partial<Bill> = {}): Bill => ({
  id: 'b', number: 'X1', supplierId: 'v', date: '2026-03-01', dueDate: '2026-03-15', category: 'Inventory / restock',
  items: [{ description: 'Rice', qty: 2, price: 500 }], payments: [], ...p,
});

describe('bills', () => {
  it('computes balance and status', () => {
    expect(billBalance(bill())).toBe(1000);
    expect(billStatus(bill(), '2026-03-10')).toBe('due');
    expect(billStatus(bill(), '2026-03-16')).toBe('overdue');
    const part = bill({ payments: [{ id: 'p', date: '2026-03-05', amount: 400, method: 'cash' }] });
    expect(billStatus(part, '2026-03-10')).toBe('partial');
    expect(billBalance(part)).toBe(600);
    expect(billStatus(bill({ payments: [{ id: 'p', date: '2026-03-05', amount: 1000, method: 'cash' }] }), '2026-04-01')).toBe('paid');
  });
  it('summarises payables', () => {
    const s = payablesSummary([bill(), bill({ id: 'c', dueDate: '2026-03-20' })], '2026-03-16');
    expect(s).toEqual({ unpaid: 2000, overdue: 1000, dueSoon: 1000, overdueCount: 1 });
    expect(accountsPayable([bill(), bill()])).toBe(2000);
  });
  it('puts unpaid bills on the balance sheet', () => {
    const s = seedState(new Date('2026-06-10T00:00:00Z'));
    const bs = balanceSheet(s);
    const ap = bs.liabilities.find((l) => l.label.startsWith('Accounts payable'))!;
    expect(ap.amount).toBeCloseTo(accountsPayable(s.bills));
    expect(ap.amount).toBeGreaterThan(0);
  });
});

describe('recurring', () => {
  it('advances dates and clamps month ends', () => {
    expect(advanceDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceDate('2026-01-10', 'weekly')).toBe('2026-01-17');
    expect(advanceDate('2026-11-15', 'quarterly')).toBe('2027-02-15');
    expect(advanceDate('2024-02-29', 'yearly')).toBe('2025-02-28');
  });
  it('posts every missed occurrence and skips inactive templates', () => {
    const t: RecurringTxn[] = [
      { id: 'r', name: 'Rent', type: 'expense', amount: 3000, category: 'Rent', method: 'cash', frequency: 'monthly', nextDate: '2026-01-15', active: true },
      { id: 's', name: 'Off', type: 'expense', amount: 1, category: 'Other', method: 'cash', frequency: 'monthly', nextDate: '2026-01-01', active: false },
    ];
    const out = postDueRecurring(t, '2026-03-20');
    expect(out.entries.map((e) => e.date)).toEqual(['2026-01-15', '2026-02-15', '2026-03-15']);
    expect(out.templates[0].nextDate).toBe('2026-04-15');
    expect(out.templates[1]).toBe(t[1]);
    expect(postDueRecurring(out.templates, '2026-03-20').entries).toHaveLength(0);
  });
  it('seed data posts nothing on load', () => {
    const s = seedState();
    expect(postDueRecurring(s.recurring, new Date().toISOString().slice(0, 10)).entries).toHaveLength(0);
  });
});

describe('bank feed', () => {
  const rules = [
    { id: '1', contains: 'gcash in', direction: 'in' as const, category: 'Store sales' },
    { id: '2', contains: 'power', direction: 'out' as const, category: 'Electricity' },
  ];
  it('matches rules by text and direction', () => {
    expect(suggestCategory({ description: 'GCASH IN from Ana', amount: 250 }, rules)).toBe('Store sales');
    expect(suggestCategory({ description: 'GCASH IN reversal', amount: -250 }, rules)).toBeUndefined();
    expect(suggestCategory({ description: 'City Power Co-op', amount: -1800 }, rules)).toBe('Electricity');
  });
  it('parses CSV with an amount column or debit/credit columns', () => {
    const a = parseStatementCsv('Date,Description,Amount\n2026-03-01,"Store, deposit",1500\n03/02/2026,Water bill,-450\n', 'bank');
    expect(a.map((x) => [x.date, x.description, x.amount])).toEqual([['2026-03-01', 'Store, deposit', 1500], ['2026-03-02', 'Water bill', -450]]);
    const b = parseStatementCsv('Txn Date,Details,Debit,Credit\n2026-03-03,ATM,500,\n2026-03-04,Transfer in,,2000', 'ewallet');
    expect(b.map((x) => x.amount)).toEqual([-500, 2000]);
    expect(b[0].status).toBe('review');
    expect(parseStatementCsv('', 'bank')).toEqual([]);
  });
});

describe('chart of accounts', () => {
  it('balances: equity = assets − liabilities', () => {
    const s = seedState();
    const coa = chartOfAccounts(s, new Date().toISOString().slice(0, 10));
    const sum = (t: string) => coa.filter((a) => a.type === t).reduce((x, a) => x + a.balance, 0);
    expect(sum('Equity')).toBeCloseTo(sum('Asset') - sum('Liability'));
    expect(coa.find((a) => a.name === 'Accounts payable')!.balance).toBeCloseTo(accountsPayable(s.bills));
  });
});

describe('search and tasks', () => {
  const s = seedState();
  it('finds suppliers, bills and pages', () => {
    const r = searchAll(s, 'panay', [{ id: 'bills', label: 'Bills', blurb: 'What you owe' }]);
    expect(r.some((x) => x.kind === 'Supplier')).toBe(true);
    expect(searchAll(s, 'owe', [{ id: 'bills', label: 'Bills', blurb: 'What you owe' }])[0]).toMatchObject({ kind: 'Page', href: '#/bills' });
    expect(searchAll(s, '  ', [])).toEqual([]);
  });
  it('tracks setup progress', () => {
    const fresh = setupTasks(emptyState({ businessName: 'A', owner: 'B' }));
    expect(fresh.flatMap((g) => g.tasks).filter((t) => t.done).length).toBe(0);
    const demo = setupTasks(s).flatMap((g) => g.tasks);
    expect(demo.find((t) => t.id === 'supplier')!.done).toBe(true);
    expect(demo.find((t) => t.id === 'bank')!.done).toBe(false);
  });
  it('lists ongoing work', () => {
    const t = ongoingTasks(s, new Date().toISOString().slice(0, 10), 1, 1);
    expect(t.map((x) => x.id)).toEqual(expect.arrayContaining(['bills', 'bank', 'tax']));
    expect(t.find((x) => x.id === 'tax')!.severity).toBe('critical');
    expect(ongoingTasks(emptyState({}), '2026-01-01', 0, 0)).toEqual([]);
  });
});
