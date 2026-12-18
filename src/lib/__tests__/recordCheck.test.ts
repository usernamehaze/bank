import { checkRecords, evidenceForSeed, evidenceFromEntries, type RecordEvidence } from '../recordCheck';
import type { BankTxn, Entry } from '../types';

const honest: RecordEvidence = { verifiedShare: 0.8, tillShare: 0.4, digitalShare: 0.5, statementGap: 1.02, spike: 1.05, impliedMargin: 0.22, roundShare: 0.1, repeatShare: 0.05, months: 12 };

describe('record check', () => {
  it('trusts records backed by statements', () => {
    const r = checkRecords(honest, 100000);
    expect(r.level).toBe('verified');
    expect(r.flags).toHaveLength(0);
    expect(r.proven).toBeCloseTo(80000);
  });
  it('calls out padded records and explains each sign', () => {
    const r = checkRecords({ ...honest, verifiedShare: 0.05, tillShare: 0, statementGap: 1.9, spike: 1.8, impliedMargin: 0.7 }, 100000);
    expect(r.level).toBe('doubtful');
    expect(r.flags.map((f) => f.id)).toEqual(expect.arrayContaining(['gap', 'spike', 'margin']));
    expect(r.flags.every((f) => f.ask.length > 10)).toBe(true);
    expect(r.countable).toBeLessThan(60000);
  });
  it('asks to check typed-only records', () => {
    expect(checkRecords({ ...honest, verifiedShare: 0.1, tillShare: 0.05, statementGap: null }, 50000).level).toBe('check');
  });
  it('plants a padded demo borrower', () => {
    const e = evidenceForSeed({ id: 'B-217', sharing: true, digitalShare: 0.4, salesTrend: 0.1, memberSince: '2024-01-01' });
    expect(checkRecords(e, 90000).level).toBe('doubtful');
  });
  it('matches sales to imported statement lines', () => {
    const entries: Entry[] = [
      { id: 's1', date: '2026-11-02', type: 'sale', amount: 1200, category: 'Store sales', method: 'ewallet' },
      { id: 's2', date: '2026-11-03', type: 'sale', amount: 800, category: 'Store sales', method: 'cash', note: 'POS: 4 item(s)' },
      { id: 'x1', date: '2026-11-04', type: 'expense', amount: 1500, category: 'Inventory / restock', method: 'cash' },
    ];
    const feed: BankTxn[] = [{ id: 't1', date: '2026-11-03', description: 'GCash in', amount: 1200, account: 'ewallet', status: 'review' }];
    const e = evidenceFromEntries(entries, feed, '2026-11-20');
    expect(e.verifiedShare).toBeCloseTo(0.6);
    expect(e.tillShare).toBeCloseTo(0.4);
    expect(e.statementGap).toBeNull(); // one statement line is too little to compare
    expect(e.impliedMargin).toBeCloseTo(0.25);
  });
  it('compares digital sales with statements only when they cover the period', () => {
    const entries: Entry[] = Array.from({ length: 6 }, (_, i) => ({ id: `d${i}`, date: `2026-10-${String(1 + i * 6).padStart(2, '0')}`, type: 'sale' as const, amount: 2000, category: 'Store sales', method: 'ewallet' as const }));
    const feed: BankTxn[] = Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, date: `2026-10-${String(1 + i * 6).padStart(2, '0')}`, description: 'GCash in', amount: 1000, account: 'ewallet' as const, status: 'review' as const }));
    const e = evidenceFromEntries(entries, feed, '2026-11-20');
    expect(e.statementGap).toBeCloseTo(2);
    expect(checkRecords(e, 12000).flags.some((f) => f.id === 'gap')).toBe(true);
  });
});
