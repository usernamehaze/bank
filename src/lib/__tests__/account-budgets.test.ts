import { describe, expect, it } from 'vitest';
import { hashPin, pinProblem, verifyPin, initials } from '../account';
import { budgetStatus, spendingInsights } from '../budgets';
import type { Entry } from '../types';

describe('PIN', () => {
  it('hashes with a salt and verifies', async () => {
    const h = await hashPin('2580', 'abc');
    expect(h).toHaveLength(64);
    expect(h).not.toBe(await hashPin('2580', 'xyz'));
    expect(await verifyPin('2580', 'abc', h)).toBe(true);
    expect(await verifyPin('2581', 'abc', h)).toBe(false);
    expect(await verifyPin('2580', undefined, h)).toBe(false);
  });
  it('rejects weak PINs', () => {
    expect(pinProblem('12')).toMatch(/4 to 6/);
    expect(pinProblem('1111')).toMatch(/repeating/);
    expect(pinProblem('1234')).toMatch(/sequences/);
    expect(pinProblem('4321')).toMatch(/sequences/);
    expect(pinProblem('2580')).toBeNull();
    expect(initials('Rosa Dela Cruz')).toBe('RD');
  });
});

const e = (date: string, category: string, amount: number): Entry => ({ id: date + category + amount, date, type: 'expense', amount, category, method: 'cash' });

describe('budgets', () => {
  const entries = [e('2026-03-02', 'Transport', 300), e('2026-03-09', 'Transport', 250), e('2026-03-05', 'Rent', 3000), e('2026-02-03', 'Transport', 200), e('2026-02-25', 'Transport', 900)];
  it('tracks spending per budget', () => {
    const s = budgetStatus([{ id: 'a', category: 'Transport', limit: 600 }, { id: 'b', category: 'Rent', limit: 3000 }, { id: 'c', category: 'Water', limit: 500 }], entries, '2026-03-10');
    expect(s.map((x) => [x.spent, x.state])).toEqual([[550, 'near'], [3000, 'over'], [0, 'ok']]);
    expect(s[0].left).toBe(50);
  });
  it('compares with the same days last month', () => {
    const r = spendingInsights(entries, '2026-03-10', (n) => String(Math.round(n)));
    expect(r.byCategory.find((c) => c.category === 'Transport')).toEqual({ category: 'Transport', now: 550, before: 200 });
    expect(r.insights.map((i) => i.id)).toEqual(['total', 'jump', 'top', 'pace']);
    expect(r.daily).toBeCloseTo(355);
    expect(r.projected).toBeCloseTo(355 * 31);
  });
});

import { cashFlowBuckets } from '../activity';
describe('cash flow buckets', () => {
  const es: Entry[] = [
    { id: '1', date: '2026-03-09', type: 'sale', amount: 100, category: 'Store sales', method: 'cash' },
    { id: '2', date: '2026-03-15', type: 'expense', amount: 40, category: 'Rent', method: 'cash' },
    { id: '3', date: '2026-03-02', type: 'sale', amount: 7, category: 'Store sales', method: 'cash' },
    { id: '4', date: '2026-02-20', type: 'sale', amount: 5, category: 'Store sales', method: 'cash' },
  ];
  it('groups by Monday-start weeks', () => {
    const w = cashFlowBuckets(es, '2026-03-15', 'weekly', 3); // 15 Mar 2026 is a Sunday
    expect(w.map((b) => b.key)).toEqual(['2026-02-23', '2026-03-02', '2026-03-09']);
    expect(w.map((b) => [b.moneyIn, b.moneyOut])).toEqual([[0, 0], [7, 0], [100, 40]]);
  });
  it('groups by month', () => {
    const m = cashFlowBuckets(es, '2026-03-15', 'monthly', 2);
    expect(m.map((b) => [b.key, b.moneyIn, b.moneyOut])).toEqual([['2026-02', 5, 0], ['2026-03', 107, 40]]);
  });
});
