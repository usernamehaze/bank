/**
 * Filing Center: turns the tax engine into a schedule of returns that are auto-prepared
 * when their period ends, then tracked through filed → paid with proof.
 * Puhunan prepares; the owner submits through the BIR's own channels (eBIRForms) and pays via an authorized channel.
 */
import type { Certificate2307, Entry, FilingRecord, TaxSettings } from './types';
import { computeQuarter, quarterRange, type Quarter } from './tax';

export type FilingForm = '1701Q' | '2551Q' | '2550Q' | '1701' | '1701A';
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
