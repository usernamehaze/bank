/**
 * Tax jurisdictions. The Philippines has a full BIR engine (tax.ts). Other countries use a simpler, configurable
 * engine: one sales tax (VAT/GST) return per period plus an annual income tax estimate.
 * Presets are starting points for small businesses registered for VAT/GST; every value can be edited, and the
 * rules (thresholds, schemes, exceptions to due dates) vary, so the UI always asks users to confirm with their authority.
 */
export type Frequency = 'monthly' | 'bimonthly' | 'quarterly' | 'annual';

export interface IntlTax {
  salesTaxName: string; // "GST", "VAT", "Sales tax"
  registered: boolean; // registered to charge VAT/GST
  rate: number; // e.g. 0.09
  pricesIncludeTax: boolean; // sales recorded with tax included
  frequency: Frequency;
  dueMonthsAfter: number; // due date = period end + N months …
  dueDay: number; // … on this day (clamped to the month's last day; 31 = end of month)
  incomeTaxRate: number; // flat estimate on profit, 0 = not set
  annualDueMonthsAfter: number; // annual return: months after year end
  annualDueDay: number;
}

export interface Jurisdiction {
  code: string;
  name: string;
  currency: string;
  locale: string;
  authority: string;
  portal: string; // where returns are filed online
  dueNote?: string;
  preset?: IntlTax;
}

const intl = (p: Partial<IntlTax>): IntlTax => ({
  salesTaxName: 'VAT', registered: true, rate: 0, pricesIncludeTax: true, frequency: 'quarterly',
  dueMonthsAfter: 1, dueDay: 31, incomeTaxRate: 0, annualDueMonthsAfter: 4, annualDueDay: 30, ...p,
});

export const JURISDICTIONS: Jurisdiction[] = [
  { code: 'PH', name: 'Philippines', currency: 'PHP', locale: 'en-PH', authority: 'BIR', portal: 'eBIRForms / eFPS' },
  {
    code: 'SG', name: 'Singapore', currency: 'SGD', locale: 'en-SG', authority: 'IRAS', portal: 'myTax Portal',
    dueNote: 'GST returns are due one month after the end of each accounting period.',
    preset: intl({ salesTaxName: 'GST', rate: 0.09, frequency: 'quarterly', dueMonthsAfter: 1, dueDay: 31 }),
  },
  {
    code: 'AU', name: 'Australia', currency: 'AUD', locale: 'en-AU', authority: 'ATO', portal: 'ATO Online services for business',
    dueNote: 'Quarterly BAS is usually due on the 28th of the month after the quarter; the October–December quarter is due 28 February.',
    preset: intl({ salesTaxName: 'GST', rate: 0.1, frequency: 'quarterly', dueMonthsAfter: 1, dueDay: 28 }),
  },
  {
    code: 'GB', name: 'United Kingdom', currency: 'GBP', locale: 'en-GB', authority: 'HMRC', portal: 'Making Tax Digital software',
    dueNote: 'VAT returns are due one calendar month and seven days after the end of the VAT period.',
    preset: intl({ salesTaxName: 'VAT', rate: 0.2, frequency: 'quarterly', dueMonthsAfter: 2, dueDay: 7 }),
  },
  {
    code: 'NZ', name: 'New Zealand', currency: 'NZD', locale: 'en-NZ', authority: 'Inland Revenue', portal: 'myIR',
    dueNote: 'GST is usually due on the 28th of the month after the period, with exceptions for periods ending March and November.',
    preset: intl({ salesTaxName: 'GST', rate: 0.15, frequency: 'bimonthly', dueMonthsAfter: 1, dueDay: 28 }),
  },
  {
    code: 'CA', name: 'Canada', currency: 'CAD', locale: 'en-CA', authority: 'CRA', portal: 'CRA My Business Account',
    dueNote: 'Federal GST is 5%; HST provinces use a combined rate. Quarterly filers are due one month after the period.',
    preset: intl({ salesTaxName: 'GST/HST', rate: 0.05, frequency: 'quarterly', dueMonthsAfter: 1, dueDay: 31 }),
  },
  {
    code: 'OTHER', name: 'Other country', currency: 'USD', locale: 'en-US', authority: 'your tax authority', portal: "your tax authority's online portal",
    preset: intl({ salesTaxName: 'Sales tax', registered: false, rate: 0 }),
  },
];

export const CURRENCIES = ['PHP', 'SGD', 'AUD', 'GBP', 'NZD', 'CAD', 'USD', 'EUR', 'MYR', 'IDR', 'THB', 'VND', 'JPY', 'HKD', 'AED', 'INR'];

export const jurisdictionOf = (code?: string): Jurisdiction => JURISDICTIONS.find((j) => j.code === (code ?? 'PH')) ?? JURISDICTIONS[0];

export const isPH = (code?: string) => !code || code === 'PH';

export const FREQ_LABEL: Record<Frequency, string> = { monthly: 'Monthly', bimonthly: 'Every 2 months', quarterly: 'Quarterly', annual: 'Yearly' };
