import { describe, expect, it } from 'vitest';
import { addMonthsISO, assess, earlyWarnings, installmentOf, loanPosition, portfolio, seedBank, type BankLoan, type Borrower } from '../bank';

const base: BankLoan = { id: 'L1', borrowerId: 'B1', amount: 12000, termMonths: 12, annualRate: 0, purpose: 'x', status: 'disbursed', source: 'walk-in', appliedAt: '2026-01-01', disbursedAt: '2026-01-10', docs: [], missingDocs: [], payments: [] };
const bor: Borrower = { id: 'B1', name: 'Ana Cruz', business: 'Ana Store', industry: 'Retail', location: 'Jaro', score: 700, memberSince: '2024-01-01', avgMonthlySales: 50000, avgMonthlyNet: 10000, salesTrend: 0, digitalShare: 0.3, filingRate: 1, lastRecordDays: 1, scamIncidents: 0, sharing: true };

describe('loan position', () => {
  it('adds months safely at month ends', () => {
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsISO('2026-01-10', 12)).toBe('2027-01-10');
  });
  it('is current when every due installment is paid', () => {
    const l = { ...base, payments: [{ date: '2026-02-10', amount: 1000 }, { date: '2026-03-10', amount: 1000 }] };
    const p = loanPosition(l, '2026-03-20');
    expect(p).toMatchObject({ installment: 1000, paidCount: 2, dueCount: 2, arrears: 0, daysLate: 0, nextDue: '2026-04-10', outstanding: 10000 });
  });
  it('counts days late from the oldest unpaid due date', () => {
    const l = { ...base, payments: [{ date: '2026-02-10', amount: 1000 }] };
    const p = loanPosition(l, '2026-04-20');
    expect(p.dueCount).toBe(3);
    expect(p.arrears).toBe(2000);
    expect(p.daysLate).toBe(41); // since 10 March
  });
  it('closes when fully paid', () => {
    const l = { ...base, payments: Array.from({ length: 12 }, (_, i) => ({ date: addMonthsISO('2026-01-10', i + 1), amount: 1000 })) };
    expect(loanPosition(l, '2027-02-01')).toMatchObject({ closed: true, outstanding: 0 });
  });
});

describe('portfolio', () => {
  it('computes PAR 30 and aging', () => {
    const late = { ...base, id: 'L2', payments: [] }; // nothing paid, 3 due by 20 April
    const ok = { ...base, id: 'L3', payments: [1, 2, 3].map((i) => ({ date: addMonthsISO('2026-01-10', i), amount: 1000 })) };
    const pf = portfolio({ loans: [late, ok], borrowers: [bor] }, '2026-04-20');
    expect(pf.outstanding).toBe(12000 + 9000);
    expect(pf.par30Amount).toBe(12000);
    expect(pf.par30).toBeCloseTo(12000 / 21000);
    expect(pf.aging.find((a) => a.id === 'd61')?.count).toBe(1);
    expect(pf.aging.find((a) => a.id === 'current')?.count).toBe(1);
  });
  it('flags missed payments and heavy debt', () => {
    const w = earlyWarnings({ loans: [{ ...base, amount: 60000 }], borrowers: [bor] }, '2026-04-20');
    expect(w.map((x) => x.type)).toEqual(['late', 'debt']);
    expect(w[0].severity).toBe('critical');
  });
  it('suggests a decision from affordability and documents', () => {
    const app = { ...base, status: 'submitted' as const, amount: 24000, termMonths: 12, annualRate: 0.2 };
    expect(assess(app, bor).recommendation).toBe('approve');
    expect(installmentOf(app)).toBeCloseTo(2223.27, 1);
    expect(assess({ ...app, missingDocs: ['Valid ID'] }, bor).recommendation).toBe('review');
    expect(assess({ ...app, amount: 300000 }, { ...bor, score: 560 }).recommendation).toBe('decline');
  });
  it('builds a consistent demo portfolio', () => {
    const s = seedBank('2026-12-13');
    const pf = portfolio(s, '2026-12-13');
    expect(s.borrowers.length).toBe(22);
    expect(pf.activeLoans).toBeGreaterThan(10);
    expect(pf.par30).toBeGreaterThan(0);
    expect(pf.par30).toBeLessThan(0.4);
    expect(pf.pipeline.submitted + pf.pipeline.review).toBeGreaterThanOrEqual(5);
  });
});
