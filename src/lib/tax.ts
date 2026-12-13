/**
 * Philippine small-business tax estimates (self-employed / sole proprietor, cash basis).
 * Rates as of the TRAIN law schedule effective 2023. Estimates only — rules change; confirm with BIR or an accountant.
 */
import type { Certificate2307, Entry, TaxSettings } from './types';

export const PERCENTAGE_TAX_RATE = 0.03; // Sec. 116, non-VAT
export const VAT_RATE = 0.12;
export const VAT_THRESHOLD = 3_000_000; // gross sales/receipts per year
export const EIGHT_PCT_RATE = 0.08;
export const EIGHT_PCT_EXEMPTION = 250_000;
export const OSD_RATE = 0.4;

/** Graduated income tax table for individuals (2023 onwards). */
export function graduatedTax(taxable: number): number {
  const t = Math.max(0, taxable);
  if (t <= 250_000) return 0;
  if (t <= 400_000) return (t - 250_000) * 0.15;
  if (t <= 800_000) return 22_500 + (t - 400_000) * 0.2;
  if (t <= 2_000_000) return 102_500 + (t - 800_000) * 0.25;
  if (t <= 8_000_000) return 402_500 + (t - 2_000_000) * 0.3;
  return 2_202_500 + (t - 8_000_000) * 0.35;
}

export type Quarter = 1 | 2 | 3 | 4;

export const quarterRange = (year: number, q: Quarter) => {
  const startMonth = (q - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const lastDay = new Date(year, endMonth, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return { from: `${year}-${pad(startMonth)}-01`, to: `${year}-${pad(endMonth)}-${pad(lastDay)}` };
};

export const quarterOf = (date: string): { year: number; q: Quarter } => ({
  year: Number(date.slice(0, 4)),
  q: (Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1) as Quarter,
});

/** Loan principal and income tax itself are not deductible business expenses. */
const NOT_DEDUCTIBLE = ['Loan payment', 'Income tax (BIR)'];

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;

const sumSales = (entries: Entry[], from: string, to: string) =>
  entries.filter((e) => e.type === 'sale' && inRange(e.date, from, to)).reduce((a, e) => a + e.amount, 0);
const sumExpenses = (entries: Entry[], from: string, to: string) =>
  entries.filter((e) => e.type === 'expense' && inRange(e.date, from, to) && !NOT_DEDUCTIBLE.includes(e.category)).reduce((a, e) => a + e.amount, 0);
const sumInputVat = (entries: Entry[], from: string, to: string) =>
  entries.filter((e) => e.type === 'expense' && inRange(e.date, from, to)).reduce((a, e) => a + (e.vat ?? 0), 0);

export interface QuarterTax {
  year: number;
  q: Quarter;
  from: string;
  to: string;
  grossSales: number;
  expenses: number;
  /** 2551Q — only for non-VAT taxpayers who did not choose 8%. */
  percentageTax: number;
  /** 2550Q — VAT-registered only. */
  outputVat: number;
  inputVat: number;
  vatPayable: number;
  /** 1701Q — cumulative year-to-date computation, minus earlier quarters and 2307 credits. */
  ytdGross: number;
  ytdTaxable: number;
  ytdIncomeTax: number;
  priorQuartersTax: number;
  credits2307: number;
  incomeTaxDue: number;
  eightPctAllowed: boolean;
  optionUsed: TaxSettings['incomeTaxOption'];
  notes: string[];
}

export function computeQuarter(entries: Entry[], settings: TaxSettings, certs: Certificate2307[], year: number, q: Quarter): QuarterTax {
  const { from, to } = quarterRange(year, q);
  const notes: string[] = [];
  const grossSales = sumSales(entries, from, to);
  const expenses = sumExpenses(entries, from, to);
  const yStart = `${year}-01-01`;
  const ytdGross = sumSales(entries, yStart, to);
  const ytdExpenses = sumExpenses(entries, yStart, to);

  const eightPctAllowed = !settings.vatRegistered && ytdGross <= VAT_THRESHOLD;
  let option = settings.incomeTaxOption;
  if (option === 'eight' && !eightPctAllowed) {
    option = 'osd';
    notes.push('The 8% option is only for non-VAT taxpayers with gross sales of ₱3M or less. Computed with OSD instead.');
  }

  const incomeTaxYtd = (gross: number, exp: number) => {
    if (option === 'eight') return { taxable: Math.max(0, gross - EIGHT_PCT_EXEMPTION), tax: Math.max(0, gross - EIGHT_PCT_EXEMPTION) * EIGHT_PCT_RATE };
    const taxable = option === 'osd' ? gross * (1 - OSD_RATE) : Math.max(0, gross - exp);
    return { taxable, tax: graduatedTax(taxable) };
  };

  const ytd = incomeTaxYtd(ytdGross, ytdExpenses);
  // Tax already due for earlier quarters of the same year (what you would have paid in their 1701Q).
  let priorQuartersTax = 0;
  if (q > 1) {
    const prevTo = quarterRange(year, (q - 1) as Quarter).to;
    priorQuartersTax = incomeTaxYtd(sumSales(entries, yStart, prevTo), sumExpenses(entries, yStart, prevTo)).tax;
  }
  const credits2307 = certs.filter((c) => inRange(c.date, yStart, to)).reduce((a, c) => a + c.taxWithheld, 0);
  const priorCredits = q > 1 ? certs.filter((c) => inRange(c.date, yStart, quarterRange(year, (q - 1) as Quarter).to)).reduce((a, c) => a + c.taxWithheld, 0) : 0;
  const incomeTaxDue = Math.max(0, ytd.tax - priorQuartersTax - (credits2307 - priorCredits));

  const percentageTax = !settings.vatRegistered && option !== 'eight' ? grossSales * PERCENTAGE_TAX_RATE : 0;
  // Sales assumed VAT-inclusive when VAT-registered.
  const outputVat = settings.vatRegistered ? (grossSales * VAT_RATE) / (1 + VAT_RATE) : 0;
  const inputVat = settings.vatRegistered ? sumInputVat(entries, from, to) : 0;

  if (option === 'eight') notes.push('8% option: replaces both graduated income tax and the 3% percentage tax.');
  if (!settings.vatRegistered && ytdGross > VAT_THRESHOLD * 0.8) notes.push('Your sales are close to the ₱3M VAT threshold. Above it you must register for VAT.');

  return {
    year, q, from, to, grossSales, expenses, percentageTax, outputVat, inputVat,
    vatPayable: Math.max(0, outputVat - inputVat),
    ytdGross, ytdTaxable: ytd.taxable, ytdIncomeTax: ytd.tax, priorQuartersTax, credits2307: credits2307 - priorCredits,
    incomeTaxDue, eightPctAllowed, optionUsed: option, notes,
  };
}

/** Compare the three income tax options for a full year of sales and expenses. */
export function compareOptions(gross: number, expenses: number) {
  return {
    eight: Math.max(0, gross - EIGHT_PCT_EXEMPTION) * EIGHT_PCT_RATE,
    osd: graduatedTax(gross * (1 - OSD_RATE)) + gross * PERCENTAGE_TAX_RATE,
    itemized: graduatedTax(Math.max(0, gross - expenses)) + gross * PERCENTAGE_TAX_RATE,
  };
}

export interface Deadline {
  date: string;
  form: string;
  title: string;
  applies: boolean;
}

/** Filing calendar for a year, based on the taxpayer's settings. */
export function deadlines(year: number, settings: TaxSettings): Deadline[] {
  const eight = settings.incomeTaxOption === 'eight' && !settings.vatRegistered;
  const list: Deadline[] = [
    { date: `${year}-01-20`, form: 'Mayor’s permit', title: 'Renew business permit (typical LGU deadline — check your city hall)', applies: true },
    { date: `${year}-01-25`, form: '2551Q', title: `Percentage tax — Q4 ${year - 1}`, applies: !settings.vatRegistered && !eight },
    { date: `${year}-01-25`, form: '2550Q', title: `VAT return — Q4 ${year - 1}`, applies: settings.vatRegistered },
    { date: `${year}-04-15`, form: eight ? '1701A' : '1701', title: `Annual income tax return — ${year - 1}`, applies: true },
    { date: `${year}-04-25`, form: '2551Q', title: 'Percentage tax — Q1', applies: !settings.vatRegistered && !eight },
    { date: `${year}-04-25`, form: '2550Q', title: 'VAT return — Q1', applies: settings.vatRegistered },
    { date: `${year}-05-15`, form: '1701Q', title: 'Quarterly income tax — Q1', applies: true },
    { date: `${year}-07-25`, form: '2551Q', title: 'Percentage tax — Q2', applies: !settings.vatRegistered && !eight },
    { date: `${year}-07-25`, form: '2550Q', title: 'VAT return — Q2', applies: settings.vatRegistered },
    { date: `${year}-08-15`, form: '1701Q', title: 'Quarterly income tax — Q2', applies: true },
    { date: `${year}-10-25`, form: '2551Q', title: 'Percentage tax — Q3', applies: !settings.vatRegistered && !eight },
    { date: `${year}-10-25`, form: '2550Q', title: 'VAT return — Q3', applies: settings.vatRegistered },
    { date: `${year}-11-15`, form: '1701Q', title: 'Quarterly income tax — Q3', applies: true },
  ];
  return list.filter((d) => d.applies);
}

export function upcomingDeadlines(today: string, settings: TaxSettings, count = 4): Deadline[] {
  const y = Number(today.slice(0, 4));
  return [...deadlines(y, settings), ...deadlines(y + 1, settings)].filter((d) => d.date >= today).slice(0, count);
}
