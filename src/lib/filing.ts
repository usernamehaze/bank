/**
 * Filing Center: turns the tax engine into a schedule of returns that are auto-prepared
 * when their period ends, then tracked through filed → paid with proof.
 * Centimo prepares; the owner submits through the BIR's own channels (eBIRForms) and pays via an authorized channel.
 */
import type { Certificate2307, Entry, FilingRecord, TaxSettings } from './types';
import { computeQuarter, quarterRange, type Quarter } from './tax';
import { isPH, jurisdictionOf, type Frequency, type IntlTax } from './jurisdictions';

export type FilingForm = '1701Q' | '2551Q' | '2550Q' | '1701' | '1701A' | (string & {});
export type FilingStatus = 'upcoming' | 'ready' | 'due-soon' | 'overdue' | 'filed' | 'paid';

export interface FigureLine {
  label: string;
  amount: number;
  strong?: boolean;
}

export interface ScheduledReturn {
  key: string; // e.g. "1701Q-2026-Q3"
  form: FilingForm;
  title: string;
  period: string; // e.g. "Q3 2026"
  from: string;
  to: string;
  dueDate: string;
  lines: FigureLine[];
  payable: number;
  nilReturn: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** BIR due dates: quarterly percentage tax / VAT on the 25th day after quarter end; 1701Q on May 15, Aug 15, Nov 15; annual on Apr 15. */
export function dueDateFor(form: FilingForm, year: number, q: Quarter): string {
  if (form === '1701' || form === '1701A') return `${year + 1}-04-15`;
  if (form === '1701Q') return `${year}-${['05', '08', '11'][q - 1]}-15`;
  const m = q * 3 + 1; // month after quarter end
  return m > 12 ? `${year + 1}-01-25` : `${year}-${pad(m)}-25`;
}

export function buildSchedule(entries: Entry[], tax: TaxSettings, certs: Certificate2307[], year: number): ScheduledReturn[] {
  if (!isPH(tax.country)) return buildIntlSchedule(entries, tax, year);
  const out: ScheduledReturn[] = [];
  for (const q of [1, 2, 3, 4] as Quarter[]) {
    const r = computeQuarter(entries, tax, certs, year, q);
    const { from, to } = quarterRange(year, q);
    const eight = r.optionUsed === 'eight';

    // Income tax: 1701Q for Q1–Q3, annual return for the full year (covers Q4).
    const incomeForm: FilingForm = q < 4 ? '1701Q' : eight ? '1701A' : '1701';
    const taxableLabel = eight ? 'Gross sales less ₱250,000 (8% option)' : r.optionUsed === 'osd' ? 'Taxable income after 40% OSD' : 'Taxable income (sales less expenses)';
    out.push({
      key: `${incomeForm}-${year}-${q < 4 ? `Q${q}` : 'Y'}`,
      form: incomeForm,
      title: q < 4 ? 'Quarterly income tax return' : 'Annual income tax return',
      period: q < 4 ? `Q${q} ${year}` : `Year ${year}`,
      from: `${year}-01-01`, // income tax returns are cumulative from January
      to,
      dueDate: dueDateFor(incomeForm, year, q),
      lines: [
        { label: 'Gross sales / receipts (year to date)', amount: r.ytdGross },
        { label: taxableLabel, amount: r.ytdTaxable },
        { label: `Income tax due, year to date (${eight ? '8%' : 'graduated rates'})`, amount: r.ytdIncomeTax },
        { label: 'Less: tax due in earlier quarters', amount: -r.priorQuartersTax },
        { label: 'Less: creditable tax withheld (BIR 2307)', amount: -r.credits2307 },
        { label: 'Tax still due', amount: r.incomeTaxDue, strong: true },
      ],
      payable: r.incomeTaxDue,
      nilReturn: r.ytdGross === 0,
    });

    if (!tax.vatRegistered && !eight) {
      out.push({
        key: `2551Q-${year}-Q${q}`,
        form: '2551Q',
        title: 'Quarterly percentage tax return',
        period: `Q${q} ${year}`,
        from, to,
        dueDate: dueDateFor('2551Q', year, q),
        lines: [
          { label: 'Gross sales / receipts for the quarter', amount: r.grossSales },
          { label: 'Percentage tax due (3% of gross)', amount: r.percentageTax, strong: true },
        ],
        payable: r.percentageTax,
        nilReturn: r.grossSales === 0,
      });
    }
    if (tax.vatRegistered) {
      out.push({
        key: `2550Q-${year}-Q${q}`,
        form: '2550Q',
        title: 'Quarterly VAT return',
        period: `Q${q} ${year}`,
        from, to,
        dueDate: dueDateFor('2550Q', year, q),
        lines: [
          { label: 'VATable sales for the quarter (VAT-inclusive)', amount: r.grossSales },
          { label: 'Output VAT (12/112)', amount: r.outputVat },
          { label: 'Less: input VAT on purchases', amount: -r.inputVat },
          { label: 'VAT payable', amount: r.vatPayable, strong: true },
        ],
        payable: r.vatPayable,
        nilReturn: r.grossSales === 0,
      });
    }
  }
  return out;
}

export function filingStatus(ret: ScheduledReturn, record: FilingRecord | undefined, today: string, soonDays = 14): FilingStatus {
  if (record?.paidAt || (record?.filedAt && record.payable <= 0)) return 'paid';
  if (record?.filedAt) return 'filed';
  if (today <= ret.to) return 'upcoming'; // period not over yet
  if (today > ret.dueDate) return 'overdue';
  const days = (new Date(ret.dueDate).getTime() - new Date(today).getTime()) / 86_400_000;
  return days <= soonDays ? 'due-soon' : 'ready';
}

/** True if the books changed after a return was filed (an amended return may be needed). */
export function figuresChanged(ret: ScheduledReturn, record: FilingRecord | undefined): boolean {
  if (!record?.filedAt) return false;
  return Math.abs(ret.payable - record.payable) >= 1;
}

export interface Compliance {
  filed: number;
  onTime: number;
  late: number;
  overdue: number;
  onTimeRate: number; // 0..1 of returns that were due
}

export function compliance(schedule: ScheduledReturn[], records: FilingRecord[], today: string): Compliance {
  let filed = 0, onTime = 0, late = 0, overdue = 0;
  for (const ret of schedule) {
    if (today <= ret.dueDate && !records.find((r) => r.key === ret.key)?.filedAt) continue; // not yet due
    const rec = records.find((r) => r.key === ret.key);
    if (rec?.filedAt) {
      filed++;
      if (rec.filedAt <= ret.dueDate) onTime++;
      else late++;
    } else overdue++;
  }
  const due = filed + overdue;
  return { filed, onTime, late, overdue, onTimeRate: due ? onTime / due : 1 };
}

// ---------- Other countries: one VAT/GST return per period + annual income tax estimate ----------

const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-based
/** Date that is `months` months after the end of month `endMonth` (1-based), on `day` (clamped). */
export function dueAfter(year: number, endMonth: number, months: number, day: number): string {
  const idx = year * 12 + (endMonth - 1) + months;
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${pad(m)}-${pad(Math.min(day, lastDay(y, m)))}`;
}

const PERIOD_MONTHS: Record<Frequency, number> = { monthly: 1, bimonthly: 2, quarterly: 3, annual: 12 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Same deductibility rule as the PH engine: loan principal and income tax itself are not expenses.
const NOT_DEDUCTIBLE = ['Loan payment', 'Income tax (BIR)', 'Income tax'];

export const intlSettings = (tax: TaxSettings): IntlTax => tax.intl ?? jurisdictionOf(tax.country).preset!;

export function buildIntlSchedule(entries: Entry[], tax: TaxSettings, year: number): ScheduledReturn[] {
  const t = intlSettings(tax);
  const out: ScheduledReturn[] = [];
  const inRange = (d: string, from: string, to: string) => d >= from && d <= to;
  const sales = (from: string, to: string) => entries.filter((e) => e.type === 'sale' && inRange(e.date, from, to)).reduce((a, e) => a + e.amount, 0);
  const expenses = (from: string, to: string) =>
    entries.filter((e) => e.type === 'expense' && inRange(e.date, from, to) && !NOT_DEDUCTIBLE.includes(e.category)).reduce((a, e) => a + e.amount, 0);
  const inputTax = (from: string, to: string) => entries.filter((e) => e.type === 'expense' && inRange(e.date, from, to)).reduce((a, e) => a + (e.vat ?? 0), 0);
  const outputOf = (gross: number) => (t.pricesIncludeTax ? (gross * t.rate) / (1 + t.rate) : gross * t.rate);

  if (t.registered && t.rate > 0) {
    const n = PERIOD_MONTHS[t.frequency];
    for (let start = 1; start <= 12; start += n) {
      const end = start + n - 1;
      const from = `${year}-${pad(start)}-01`;
      const to = `${year}-${pad(end)}-${pad(lastDay(year, end))}`;
      const label = n === 12 ? `Year ${year}` : n === 1 ? `${MONTHS[start - 1]} ${year}` : n === 3 ? `Q${(start + 2) / 3} ${year}` : `${MONTHS[start - 1]}–${MONTHS[end - 1]} ${year}`;
      const code = n === 12 ? 'Y' : n === 1 ? `M${pad(start)}` : n === 3 ? `Q${(start + 2) / 3}` : `P${(start + 1) / 2}`;
      const gross = sales(from, to);
      const output = outputOf(gross);
      const input = inputTax(from, to);
      const payable = Math.max(0, output - input);
      out.push({
        key: `${t.salesTaxName}-${year}-${code}`,
        form: `${t.salesTaxName} return`,
        title: `${t.salesTaxName} return`,
        period: label, from, to,
        dueDate: dueAfter(year, end, t.dueMonthsAfter, t.dueDay),
        lines: [
          { label: `Sales for the period${t.pricesIncludeTax ? ` (${t.salesTaxName}-inclusive)` : ''}`, amount: gross },
          { label: `Output ${t.salesTaxName} (${Math.round(t.rate * 1000) / 10}%)`, amount: output },
          { label: `Less: input ${t.salesTaxName} on purchases`, amount: -input },
          { label: `${t.salesTaxName} payable`, amount: payable, strong: true },
        ],
        payable,
        nilReturn: gross === 0,
      });
    }
  }

  if (t.incomeTaxRate > 0) {
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;
    const gross = sales(from, to);
    const net = t.registered && t.rate > 0 && t.pricesIncludeTax ? gross - outputOf(gross) : gross;
    const exp = expenses(from, to);
    const profit = Math.max(0, net - exp);
    const due = profit * t.incomeTaxRate;
    out.push({
      key: `INCOME-${year}-Y`,
      form: 'Income tax return',
      title: 'Annual income tax return (estimate)',
      period: `Year ${year}`, from, to,
      dueDate: dueAfter(year, 12, t.annualDueMonthsAfter, t.annualDueDay),
      lines: [
        { label: t.registered && t.rate > 0 && t.pricesIncludeTax ? `Sales excluding ${t.salesTaxName}` : 'Sales', amount: net },
        { label: 'Less: deductible expenses', amount: -exp },
        { label: 'Taxable profit (estimate)', amount: profit },
        { label: `Estimated tax (${Math.round(t.incomeTaxRate * 1000) / 10}% flat estimate)`, amount: due, strong: true },
      ],
      payable: due,
      nilReturn: gross === 0,
    });
  }
  return out;
}
