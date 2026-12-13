import { amortization, monthlyPayment } from '../finance';
import { scoreBusiness } from '../creditScore';
import type { BusinessProfile, Entry } from '../types';

describe('loan math', () => {
  it('computes amortized payment', () => {
    expect(monthlyPayment(12000, 0, 12)).toBe(1000);
    expect(monthlyPayment(50000, 0.24, 12)).toBeCloseTo(4727.98, 1);
    const rows = amortization(50000, 0.24, 12);
    expect(rows[11].balance).toBeCloseTo(0, 2);
  });
});

describe('scoreBusiness', () => {
  const profile: BusinessProfile = { businessName: 'X', owner: 'Y', businessType: 'Sari-sari', location: 'Iloilo', monthsOperating: 30, existingMonthlyDebt: 0, billsOnTimeRate: 0.95, equipmentValue: 0, cashOnHand: 0 };
  const make = (salesPerMonth: number[], margin: number, digital = 0.5): Entry[] =>
    salesPerMonth.flatMap((s, i) => {
      const d = `2026-${String(i + 1).padStart(2, '0')}-10`;
      return [
        { id: `s${i}a`, date: d, type: 'sale', amount: s * (1 - digital), category: 'Sales', method: 'cash' },
        { id: `s${i}b`, date: d, type: 'sale', amount: s * digital, category: 'Sales', method: 'ewallet' },
        { id: `e${i}`, date: d, type: 'expense', amount: s * (1 - margin), category: 'Inventory', method: 'cash' },
      ] as Entry[];
    });
  it('rewards steady, profitable businesses', () => {
    const good = scoreBusiness(profile, make([50000, 52000, 51000, 53000, 54000, 55000], 0.3));
    expect(good.score).toBeGreaterThanOrEqual(750);
    expect(good.recommendedLoan).toBeGreaterThan(0);
  });
  it('penalizes volatile, unprofitable, indebted businesses', () => {
    const bad = scoreBusiness({ ...profile, monthsOperating: 3, billsOnTimeRate: 0.4, existingMonthlyDebt: 8000 }, make([60000, 10000, 45000, 5000], 0.02, 0));
    expect(bad.score).toBeLessThan(580);
  });
  it('stays near the middle with little data', () => {
    const r = scoreBusiness(profile, make([40000], 0.25));
    expect(r.limitedData).toBe(true);
    expect(r.score).toBeGreaterThan(450);
    expect(r.score).toBeLessThan(750);
  });
});
