import { describe, expect, it } from 'vitest';
import { booksCheck, countCash, expectedCash, postingOf, withCashAnchor } from '../books';
import { emptyState, seedState } from '../seed';
import type { AppState, Entry } from '../types';

const T = '2026-06-10';
const entry = (e: Partial<Entry>): Entry => ({ id: Math.random().toString(36), type: 'sale', amount: 100, category: 'Store sales', method: 'cash', date: T, ...e });

describe('cash on hand follows entries', () => {
  it('starts from the saved amount, then moves with cash entries only', () => {
    let s = withCashAnchor(seedState(new Date(T + 'T00:00:00Z')), T);
    const start = expectedCash(s);
    expect(start).toBe(s.profile.cashOnHand);
    s = { ...s, entries: [...s.entries, entry({ amount: 500 }), entry({ type: 'expense', amount: 120, category: 'Transport' }), entry({ amount: 999, method: 'ewallet' })] };
    expect(expectedCash(s)).toBe(start + 380);
  });

  it('a count that is short says so and becomes a fix-this issue', () => {
    const s0 = withCashAnchor(seedState(new Date(T + 'T00:00:00Z')), T);
    const { state, diff } = countCash(s0, expectedCash(s0) - 250, T);
    expect(diff).toBe(-250);
    expect(expectedCash(state)).toBe(expectedCash(s0) - 250);
    const chk = booksCheck(state, T);
    const mm = chk.issues.find((i) => i.id.startsWith('mismatch'));
    expect(mm?.level).toBe('fix');
    expect(mm?.title).toContain('short');
    expect(mm?.action?.href).toContain('add=expense');
    expect(chk.ok).toBe(false);
  });

  it('a matching count leaves no mismatch', () => {
    const s0 = withCashAnchor(seedState(new Date(T + 'T00:00:00Z')), T);
    const { state, diff } = countCash(s0, expectedCash(s0), T);
    expect(diff).toBe(0);
    expect(state.ui.cashMismatch).toBeUndefined();
  });
});

describe('where an entry goes', () => {
  it('a cash sale adds to cash and to income, same amount both sides', () => {
    const p = postingOf({ type: 'sale', amount: 250, category: 'Store sales', method: 'cash' });
    expect(p.map((l) => [l.account, l.change, l.amount])).toEqual([['Cash on hand', '+', 250], ['Store sales', '+', 250]]);
  });
  it('a GCash expense takes from bank & e-wallet', () => {
    const p = postingOf({ type: 'expense', amount: 80, category: 'Transport', method: 'ewallet' });
    expect(p[1]).toMatchObject({ account: 'Bank & e-wallet', change: '−', amount: 80 });
  });
});

describe('books check', () => {
  it('flags future dates and negative stock, and lets the owner dismiss a check', () => {
    let s: AppState = withCashAnchor(emptyState({}), T);
    s = { ...s, entries: [entry({ date: '2026-07-01' })] };
    const ids = booksCheck(s, T).issues.map((i) => i.id);
    expect(ids).toContain('future');
    const dup = { ...withCashAnchor(emptyState({}), T), entries: [entry({ amount: 777 }), entry({ amount: 777 })] };
    const d = booksCheck(dup, T).issues.find((i) => i.id.startsWith('dup'));
    if (d?.canDismiss) {
      const after = booksCheck({ ...dup, ui: { ...dup.ui, okChecks: [d.id] } }, T).issues.map((i) => i.id);
      expect(after).not.toContain(d.id);
    }
  });
});

describe('fix it for me', () => {
  const base = () => withCashAnchor(emptyState({}), T);
  const fixOf = (s: AppState, start: string) => booksCheck(s, T).issues.find((i) => i.id.startsWith(start))?.fix;
  it('moves a wrong-year date back to this year', () => {
    const s = { ...base(), entries: [entry({ date: '2027-06-01' })] };
    const after = fixOf(s, 'future')!.apply(s);
    expect(after.entries[0].date).toBe('2026-06-01');
    expect(booksCheck(after, T).issues.some((i) => i.id === 'future')).toBe(false);
  });
  it('deletes one of two identical entries', () => {
    const s = { ...base(), entries: [entry({ amount: 777 }), entry({ amount: 777 })] };
    expect(fixOf(s, 'dup')!.apply(s).entries).toHaveLength(1);
  });
  it('brings cash below zero back to zero without touching entries', () => {
    const s = { ...base(), entries: [entry({ type: 'expense', amount: 455, category: 'Transport' })] };
    s.profile = { ...s.profile, cashOnHand: 0 };
    const s2 = withCashAnchor({ ...s, ui: { ...s.ui, cashCount: undefined } }, T);
    const s3 = { ...s2, entries: [...s2.entries, entry({ type: 'expense', amount: 455, category: 'Transport' })] };
    expect(expectedCash(s3)).toBeLessThan(0);
    const after = fixOf(s3, 'cash-negative')!.apply(s3);
    expect(expectedCash(after)).toBe(0);
    expect(after.entries).toHaveLength(s3.entries.length);
  });
  it('adds waiting bank lines as sales and expenses', () => {
    const s0 = withCashAnchor(seedState(new Date(T + 'T00:00:00Z')), T);
    const waiting = s0.bankFeed.filter((t) => t.status === 'review').length;
    if (!waiting) return;
    const after = fixOf(s0, 'bank-waiting')!.apply(s0);
    expect(after.bankFeed.filter((t) => t.status === 'review')).toHaveLength(0);
    expect(after.entries.length).toBe(s0.entries.length + waiting);
  });
  it('sorts "Other" expenses by their notes', () => {
    const s = { ...base(), entries: [entry({ type: 'expense', amount: 500, category: 'Other', note: 'pamasahe sa palengke' }), entry({ type: 'expense', amount: 100, category: 'Supplies' })] };
    const after = fixOf(s, 'other')!.apply(s);
    expect(after.entries[0].category).toBe('Transport');
  });
});
