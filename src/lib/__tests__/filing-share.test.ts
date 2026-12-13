import { buildSchedule, compliance, dueDateFor, figuresChanged, filingStatus } from '../filing';
import { analyzeSnapshot, buildSnapshot, consentStatus, decodeSnapshot, encodeSnapshot, isExpired, tokenFromInput, type Snapshot } from '../share';
import { seedState } from '../seed';
import type { Entry, FilingRecord, TaxSettings } from '../types';

const sale = (date: string, amount: number): Entry => ({ id: date + amount, date, type: 'sale', amount, category: 'Store sales', method: 'cash' });

describe('filing schedule', () => {
  it('uses BIR due dates', () => {
    expect(dueDateFor('1701Q', 2026, 1)).toBe('2026-05-15');
    expect(dueDateFor('1701Q', 2026, 3)).toBe('2026-11-15');
    expect(dueDateFor('2551Q', 2026, 2)).toBe('2026-07-25');
    expect(dueDateFor('2550Q', 2026, 4)).toBe('2027-01-25');
    expect(dueDateFor('1701A', 2026, 4)).toBe('2027-04-15');
  });

  it('builds the right returns for each tax setup', () => {
    const entries = [sale('2026-02-10', 300_000), sale('2026-05-10', 100_000)];
    const eight: TaxSettings = { vatRegistered: false, incomeTaxOption: 'eight' };
    const s8 = buildSchedule(entries, eight, [], 2026);
    expect(s8.map((r) => r.key)).toEqual(['1701Q-2026-Q1', '1701Q-2026-Q2', '1701Q-2026-Q3', '1701A-2026-Y']);
    expect(s8[0].payable).toBeCloseTo(4000); // (300k − 250k) × 8%
    expect(s8[1].payable).toBeCloseTo(8000); // cumulative 400k → 12k, less 4k already due

    const osd = buildSchedule(entries, { vatRegistered: false, incomeTaxOption: 'osd' }, [], 2026);
    expect(osd.filter((r) => r.form === '2551Q')).toHaveLength(4);
    expect(osd.find((r) => r.key === '2551Q-2026-Q1')!.payable).toBeCloseTo(9000);
    expect(osd.find((r) => r.key === '1701-2026-Y')).toBeTruthy();

    const vat = buildSchedule(entries, { vatRegistered: true, incomeTaxOption: 'itemized' }, [], 2026);
    expect(vat.filter((r) => r.form === '2550Q')).toHaveLength(4);
    expect(vat.find((r) => r.key === '2550Q-2026-Q3')!.nilReturn).toBe(true);
  });

  it('tracks status, changes after filing, and compliance', () => {
    const [q1, q2, q3] = buildSchedule([sale('2026-02-10', 300_000)], { vatRegistered: false, incomeTaxOption: 'eight' }, [], 2026);
    expect(filingStatus(q1, undefined, '2026-03-30')).toBe('upcoming');
    expect(filingStatus(q1, undefined, '2026-04-20')).toBe('ready');
    expect(filingStatus(q1, undefined, '2026-05-10')).toBe('due-soon');
    expect(filingStatus(q1, undefined, '2026-05-16')).toBe('overdue');

    const filed: FilingRecord = { key: q1.key, form: q1.form, period: q1.period, payable: q1.payable, lines: [], filedAt: '2026-05-12' };
    expect(filingStatus(q1, filed, '2026-05-16')).toBe('filed');
    expect(filingStatus(q1, { ...filed, paidAt: '2026-05-12' }, '2026-05-16')).toBe('paid');
    expect(figuresChanged(q1, filed)).toBe(false);
    expect(figuresChanged(q1, { ...filed, payable: 100 })).toBe(true);

    const late: FilingRecord = { key: q2.key, form: q2.form, period: q2.period, payable: 0, lines: [], filedAt: '2026-09-01' };
    const c = compliance([q1, q2, q3], [filed, late], '2026-12-01');
    expect(c).toMatchObject({ filed: 2, onTime: 1, late: 1, overdue: 1 });
    expect(c.onTimeRate).toBeCloseTo(1 / 3);
  });
});

describe('sharing with lenders', () => {
  const now = new Date('2026-12-13T10:00:00Z');
  const state = seedState(now);

  it('only includes the scopes the owner chose', () => {
    const snap = buildSnapshot(state, { scopes: ['score', 'tax'], lender: 'Test Bank', purpose: 'Working capital', days: 30, now });
    expect(snap.score?.score).toBeGreaterThan(300);
    expect(snap.tax?.returns.length).toBeGreaterThan(0);
    expect(snap.statements).toBeUndefined();
    expect(snap.transactions).toBeUndefined();
    expect(snap.receivables).toBeUndefined();
    expect(JSON.stringify(snap)).not.toContain('Manang Nena'); // no customer names ever
  });

  it('round-trips through a compressed link with a stable fingerprint', async () => {
    const snap = buildSnapshot(state, { scopes: ['score', 'statements', 'sales', 'tax', 'receivables', 'inventory', 'transactions'], lender: 'Test Bank', purpose: 'x', days: 7, now, id: 'abc' });
    const { token, fingerprint } = await encodeSnapshot(snap);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(fingerprint).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    const back = await decodeSnapshot(tokenFromInput(`https://x.app/#/lender?d=${token}`));
    expect(back?.fingerprint).toBe(fingerprint);
    expect(back?.snap.transactions?.length).toBe(snap.transactions?.length);
    expect(await decodeSnapshot('not-a-real-token')).toBeNull();
  });

  it('enforces expiry and revocation status', () => {
    const snap = buildSnapshot(state, { scopes: ['score'], lender: 'L', purpose: 'p', days: 7, now });
    expect(isExpired(snap, now)).toBe(false);
    expect(isExpired(snap, new Date('2026-12-21T00:00:00Z'))).toBe(true);
    expect(consentStatus({ expiresAt: snap.expiresAt }, now)).toBe('active');
    expect(consentStatus({ expiresAt: snap.expiresAt, revokedAt: now.toISOString() }, now)).toBe('revoked');
    expect(consentStatus({ expiresAt: '2026-01-01T00:00:00Z' }, now)).toBe('expired');
  });

  it('raises early-warning signals', () => {
    const base: Snapshot = {
      v: 1, id: 'x', lender: 'L', purpose: 'p', scopes: [], createdAt: '2026-12-13T00:00:00Z', expiresAt: '2026-12-20T00:00:00Z',
      business: { name: 'B', owner: 'O', type: 't', location: 'l', monthsOperating: 12, existingMonthlyDebt: 9000, lastRecord: '2026-11-01', tinOnFile: true },
      score: { score: 600, grade: 'Fair', avgMonthlySales: 50_000, avgMonthlyNet: 10_000, affordableMonthlyPayment: 0, recommendedLoan: 0, monthsOfRecords: 6, factors: [] },
      sales: [
        { month: '2026-07', sales: 50_000, expenses: 40_000, digital: 5_000 },
        { month: '2026-08', sales: 50_000, expenses: 40_000, digital: 5_000 },
        { month: '2026-09', sales: 50_000, expenses: 40_000, digital: 5_000 },
        { month: '2026-10', sales: 30_000, expenses: 40_000, digital: 5_000 },
        { month: '2026-12', sales: 10_000, expenses: 9_000, digital: 1_000 },
      ],
      receivables: { current: 0, d1_30: 20_000, d31_60: 0, d60plus: 0, total: 20_000, openCount: 4 },
      tax: { option: 'eight', vatRegistered: false, returns: [], filed: 1, onTime: 1, late: 0, overdue: 2, onTimeRate: 0.33 },
    };
    const titles = analyzeSnapshot(base).map((s) => s.title);
    expect(titles).toEqual(expect.arrayContaining(['Sales dropped', 'Records not updated recently', 'Existing debt is heavy', 'Large overdue receivables', 'Unfiled tax returns']));
    expect(titles).not.toContain('Strong digital payment trail');
  });
});

describe('international tax filing', () => {
  const entries = [sale('2026-01-15', 10_900), sale('2026-02-15', 10_900), sale('2026-05-01', 21_800)];

  it('computes due dates with month-end clamping', async () => {
    const { dueAfter } = await import('../filing');
    expect(dueAfter(2026, 3, 1, 31)).toBe('2026-04-30'); // Singapore: one month after
    expect(dueAfter(2026, 3, 2, 7)).toBe('2026-05-07'); // UK: 1 month + 7 days
    expect(dueAfter(2026, 12, 1, 28)).toBe('2027-01-28');
  });

  it('prepares quarterly GST returns from the Singapore preset', () => {
    const s = buildSchedule(entries, { country: 'SG', vatRegistered: false, incomeTaxOption: 'eight' }, [], 2026);
    expect(s.map((r) => r.key)).toEqual(['GST-2026-Q1', 'GST-2026-Q2', 'GST-2026-Q3', 'GST-2026-Q4']);
    expect(s[0].payable).toBeCloseTo(1800); // 21,800 incl. 9% GST → 1,800 GST
    expect(s[0].dueDate).toBe('2026-04-30');
    expect(s[3].nilReturn).toBe(true);
  });

  it('supports custom periods, exclusive pricing and an income tax estimate', () => {
    const tax: TaxSettings = {
      country: 'OTHER', vatRegistered: false, incomeTaxOption: 'eight',
      intl: { salesTaxName: 'VAT', registered: true, rate: 0.1, pricesIncludeTax: false, frequency: 'monthly', dueMonthsAfter: 1, dueDay: 20, incomeTaxRate: 0.2, annualDueMonthsAfter: 3, annualDueDay: 31 },
    };
    const s = buildSchedule([...entries, { id: 'x', date: '2026-01-20', type: 'expense', amount: 5000, category: 'Rent', method: 'cash' }], tax, [], 2026);
    expect(s.filter((r) => r.form === 'VAT return')).toHaveLength(12);
    expect(s[0]).toMatchObject({ key: 'VAT-2026-M01', dueDate: '2026-02-20' });
    expect(s[0].payable).toBeCloseTo(1090);
    const inc = s.find((r) => r.key === 'INCOME-2026-Y')!;
    expect(inc.dueDate).toBe('2027-03-31');
    expect(inc.payable).toBeCloseTo((43_600 - 5000) * 0.2);
  });

  it('skips sales tax when not registered and income tax when no rate is set', () => {
    expect(buildSchedule(entries, { country: 'OTHER', vatRegistered: false, incomeTaxOption: 'eight' }, [], 2026)).toEqual([]);
  });
});
