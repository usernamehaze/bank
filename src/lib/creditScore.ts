import type { BusinessProfile, Entry } from './types';
import { mean, monthlySummaries, slope, stdev } from './finance';
import { pct, php } from './format';

export interface Factor {
  key: string;
  label: string;
  weight: number; // points out of 100
  score: number; // 0..1
  detail: string;
  tip: string;
}

export interface CreditResult {
  score: number; // 300..850
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs work';
  factors: Factor[];
  avgMonthlySales: number;
  avgMonthlyNet: number;
  monthsOfRecords: number;
  limitedData: boolean;
  affordableMonthlyPayment: number;
  recommendedLoan: number;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Map x linearly so that `lo` → 0 and `hi` → 1 (clamped). */
const scale = (x: number, lo: number, hi: number) => clamp01((x - lo) / (hi - lo));

export const REFERENCE_RATE = 0.24; // annual, used to size a recommended loan
export const REFERENCE_TERM = 12; // months
export const MAX_DEBT_SERVICE = 0.35; // share of monthly net profit that can go to loan payments

/**
 * Alternative-data credit score for micro & small businesses without formal credit history.
 * Explainable by design: every point comes from a named factor with a tip to improve it.
 */
export function scoreBusiness(profile: BusinessProfile, entries: Entry[]): CreditResult {
  const months = monthlySummaries(entries);
  const sales = months.map((m) => m.sales);
  const nets = months.map((m) => m.net);
  const totalSales = sales.reduce((a, b) => a + b, 0);
  const totalDigital = months.reduce((a, m) => a + m.digitalSales, 0);
  const avgSales = mean(sales);
  const avgNet = mean(nets);

  const cv = avgSales > 0 ? stdev(sales) / avgSales : 1;
  const margin = totalSales > 0 ? nets.reduce((a, b) => a + b, 0) / totalSales : 0;
  const growth = avgSales > 0 ? slope(sales) / avgSales : 0;
  const digitalShare = totalSales > 0 ? totalDigital / totalSales : 0;
  const debtRatio = avgNet > 0 ? profile.existingMonthlyDebt / avgNet : profile.existingMonthlyDebt > 0 ? 1 : 0;
  const avgEntryDays = mean(months.map((m) => m.entryDays));

  const factors: Factor[] = [
    {
      key: 'history',
      label: 'Business & record history',
      weight: 15,
      score: 0.5 * scale(profile.monthsOperating, 0, 24) + 0.5 * scale(months.length, 0, 6),
      detail: `${profile.monthsOperating} months operating · ${months.length} months of records · ~${Math.round(avgEntryDays)} days logged/month`,
      tip: 'Keep logging every day. Six or more months of records counts fully.',
    },
    {
      key: 'consistency',
      label: 'Sales consistency',
      weight: 20,
      score: 1 - scale(cv, 0.1, 0.6),
      detail: `Monthly sales vary by ${pct(cv)} on average`,
      tip: 'Steady sales month to month show lenders you can pay on time.',
    },
    {
      key: 'profit',
      label: 'Profitability',
      weight: 20,
      score: scale(margin, 0, 0.3),
      detail: `Net margin ${pct(margin, 1)} · avg net ${php(avgNet)}/month`,
      tip: 'Track expenses carefully and cut costs that do not bring in sales.',
    },
    {
      key: 'growth',
      label: 'Sales trend',
      weight: 10,
      score: scale(growth, -0.1, 0.05),
      detail: `${growth >= 0 ? '+' : ''}${pct(growth, 1)} per month`,
      tip: 'A growing or stable trend helps more than one big month.',
    },
    {
      key: 'digital',
      label: 'Digital payments',
      weight: 10,
      score: scale(digitalShare, 0, 0.6),
      detail: `${pct(digitalShare)} of sales via e-wallet or bank`,
      tip: 'Accepting QR / e-wallet payments creates a verifiable trail of income.',
    },
    {
      key: 'bills',
      label: 'Bills paid on time',
      weight: 15,
      score: clamp01(profile.billsOnTimeRate),
      detail: `${pct(profile.billsOnTimeRate)} of utility & supplier bills on time`,
      tip: 'Pay electricity, water and suppliers on or before the due date.',
    },
    {
      key: 'debt',
      label: 'Existing debt burden',
      weight: 10,
      score: 1 - scale(debtRatio, 0, 0.5),
      detail: `${php(profile.existingMonthlyDebt)}/month in loan payments (${pct(debtRatio)} of net profit)`,
      tip: 'Avoid borrowing from several lenders at once, especially 5-6 lenders.',
    },
  ];

  const weighted = factors.reduce((a, f) => a + f.weight * f.score, 0) / 100;
  const limitedData = months.length < 3;
  // With very little data, pull the score toward the middle so it is not over-confident.
  const confidence = scale(months.length, 0, 3);
  const adjusted = limitedData ? 0.5 + (weighted - 0.5) * confidence : weighted;
  const score = Math.round(300 + 550 * adjusted);

  const grade: CreditResult['grade'] =
    score >= 750 ? 'Excellent' : score >= 670 ? 'Good' : score >= 580 ? 'Fair' : 'Needs work';

  const affordable = Math.max(0, avgNet * MAX_DEBT_SERVICE - profile.existingMonthlyDebt);
  const r = REFERENCE_RATE / 12;
  const pv = affordable * ((1 - Math.pow(1 + r, -REFERENCE_TERM)) / r);
  const gradeFactor = { Excellent: 1, Good: 0.85, Fair: 0.6, 'Needs work': 0.3 }[grade];
  const recommendedLoan = Math.floor((pv * gradeFactor) / 1000) * 1000;

  return {
    score,
    grade,
    factors,
    avgMonthlySales: avgSales,
    avgMonthlyNet: avgNet,
    monthsOfRecords: months.length,
    limitedData,
    affordableMonthlyPayment: affordable,
    recommendedLoan,
  };
}
