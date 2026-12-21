import { amortization, monthlyPayment } from './finance';
import type { LoanStatus } from './types';
import { checkRecords, evidenceForSeed, type RecordCheck, type RecordEvidence } from './recordCheck';

/** Bank / cooperative side of Centimo: a lender's portfolio, applications, collections and early warnings. */

export type RiskBand = 'low' | 'medium' | 'high';
export type Source = 'walk-in' | 'centimo';

export interface Borrower {
  id: string;
  name: string;
  business: string;
  industry: string;
  location: string;
  score: number; // 300..850
  memberSince: string; // YYYY-MM-DD
  avgMonthlySales: number;
  avgMonthlyNet: number;
  salesTrend: number; // last month vs prior 3-month average, e.g. -0.2
  digitalShare: number; // share of sales paid by e-wallet or bank
  filingRate: number; // share of tax returns filed on time
  lastRecordDays: number; // days since the last bookkeeping entry
  scamIncidents: number; // scam attempts flagged on the member's phone in the last 30 days
  sharing: boolean; // has an active Centimo share with this lender
  /** Proof behind the records (statements, till) and signs of padding. Demo borrowers get steady made-up values. */
  evidence?: RecordEvidence;
}

export interface Payment { date: string; amount: number }

export interface BankLoan {
  id: string;
  borrowerId: string;
  amount: number;
  termMonths: number;
  annualRate: number;
  purpose: string;
  status: LoanStatus;
  source: Source;
  appliedAt: string;
  decidedAt?: string;
  disbursedAt?: string;
  docs: string[];
  missingDocs: string[];
  payments: Payment[];
  notes?: string;
  reminders?: string[]; // dates a reminder was sent
}

export interface Advisory { id: string; date: string; title: string; text: string; lang: string; reach: number }

export interface BankState {
  institution: string;
  officer: string;
  role: string;
  pinHash?: string;
  pinSalt?: string;
  locked?: boolean;
  setup: boolean; // onboarding finished (or the demo was opened)
  contact?: string; // officer's work email or mobile, used to sign in
  instType?: string;
  branch?: string;
  staffIdLast4?: string; // only the last 4 characters of the staff ID are kept
  verifiedAt?: string;
  /** The staff member's work email or mobile was confirmed with a one-time code (Data Privacy Act). */
  contactCheck?: { contact: string; channel: 'sms' | 'email'; at: string };
  products?: string[];
  reminderLang?: 'hil' | 'tl' | 'en';
  borrowers: Borrower[];
  loans: BankLoan[];
  advisories: Advisory[];
  reviewedSignals: string[];
  /** Centi's tutorials: basics finished or skipped, guides and tips already shown. */
  tour?: { basics?: 'done' | 'skipped'; seen?: string[]; off?: boolean };
}

export const REQUIRED_DOCS = ['Valid ID', 'Barangay business permit', 'Proof of address', 'Bookkeeping records'];

// ---------- dates ----------
const DAY = 86_400_000;
export const addDaysISO = (d: string, n: number) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * DAY).toISOString().slice(0, 10);
export const addMonthsISO = (d: string, n: number) => {
  const x = new Date(d + 'T00:00:00Z');
  const day = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return x.toISOString().slice(0, 10);
};
export const daysBetweenISO = (a: string, b: string) => Math.round((new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / DAY);

// ---------- one loan ----------
export const bandOf = (score: number): RiskBand => (score >= 680 ? 'low' : score >= 600 ? 'medium' : 'high');
export const installmentOf = (l: Pick<BankLoan, 'amount' | 'annualRate' | 'termMonths'>) => monthlyPayment(l.amount, l.annualRate, l.termMonths);

export interface LoanPosition {
  installment: number;
  paidCount: number;
  dueCount: number; // installments whose due date has passed (or is today)
  arrears: number; // amount past due
  daysLate: number; // days since the oldest unpaid due date (0 if current)
  nextDue?: string;
  outstanding: number; // principal still owed
  closed: boolean;
}

/** Where a disbursed loan stands today: what is paid, what is late, what is still owed. */
export function loanPosition(l: BankLoan, today: string): LoanPosition {
  const installment = installmentOf(l);
  if (l.status !== 'disbursed' || !l.disbursedAt) return { installment, paidCount: 0, dueCount: 0, arrears: 0, daysLate: 0, outstanding: 0, closed: false };
  const paidTotal = l.payments.reduce((a, p) => a + p.amount, 0);
  const paidCount = Math.min(l.termMonths, Math.floor((paidTotal + 0.5) / installment));
  let dueCount = 0;
  for (let i = 1; i <= l.termMonths; i++) if (addMonthsISO(l.disbursedAt, i) <= today) dueCount = i;
  const missed = Math.max(0, dueCount - paidCount);
  const arrears = Math.max(0, dueCount * installment - paidTotal);
  const oldestUnpaid = missed > 0 ? addMonthsISO(l.disbursedAt, paidCount + 1) : undefined;
  const daysLate = oldestUnpaid ? Math.max(0, daysBetweenISO(oldestUnpaid, today)) : 0;
  const closed = paidCount >= l.termMonths;
  const nextDue = closed ? undefined : addMonthsISO(l.disbursedAt, paidCount + 1);
  const rows = amortization(l.amount, l.annualRate, l.termMonths);
  const outstanding = closed ? 0 : paidCount === 0 ? l.amount : rows[paidCount - 1].balance;
  return { installment, paidCount, dueCount, arrears: arrears < 1 ? 0 : arrears, daysLate: arrears < 1 ? 0 : daysLate, nextDue, outstanding, closed };
}

// ---------- portfolio ----------
export const AGING = [
  { id: 'current', label: 'Current', min: 0, max: 0 },
  { id: 'd1', label: '1–30 days', min: 1, max: 30 },
  { id: 'd31', label: '31–60 days', min: 31, max: 60 },
  { id: 'd61', label: '61–90 days', min: 61, max: 90 },
  { id: 'd90', label: 'Over 90 days', min: 91, max: Infinity },
] as const;

export interface Portfolio {
  outstanding: number;
  activeLoans: number;
  activeBorrowers: number;
  par30: number; // share of outstanding with payments over 30 days late
  par30Amount: number;
  arrears: number;
  dueNext7: { amount: number; count: number };
  aging: { id: string; label: string; amount: number; count: number }[];
  risk: { band: RiskBand; amount: number; count: number }[];
  pipeline: Record<LoanStatus, number>;
  collectedThisMonth: number;
  disbursedThisMonth: number;
}

export function portfolio(s: Pick<BankState, 'loans' | 'borrowers'>, today: string): Portfolio {
  const month = today.slice(0, 7);
  const bor = new Map(s.borrowers.map((b) => [b.id, b]));
  const active = s.loans.map((l) => ({ l, p: loanPosition(l, today) })).filter(({ l, p }) => l.status === 'disbursed' && !p.closed);
  const outstanding = active.reduce((a, x) => a + x.p.outstanding, 0);
  const par30Amount = active.filter((x) => x.p.daysLate > 30).reduce((a, x) => a + x.p.outstanding, 0);
  const in7 = addDaysISO(today, 7);
  const due = active.filter((x) => x.p.nextDue && x.p.nextDue >= today && x.p.nextDue <= in7 && x.p.daysLate === 0);
  const aging = AGING.map((g) => {
    const xs = active.filter((x) => x.p.daysLate >= g.min && x.p.daysLate <= g.max);
    return { id: g.id, label: g.label, amount: xs.reduce((a, x) => a + x.p.outstanding, 0), count: xs.length };
  });
  const risk = (['low', 'medium', 'high'] as RiskBand[]).map((band) => {
    const xs = active.filter((x) => bandOf(bor.get(x.l.borrowerId)?.score ?? 0) === band);
    return { band, amount: xs.reduce((a, x) => a + x.p.outstanding, 0), count: xs.length };
  });
  const pipeline = { submitted: 0, review: 0, approved: 0, rejected: 0, disbursed: 0 } as Record<LoanStatus, number>;
  for (const l of s.loans) pipeline[l.status]++;
  return {
    outstanding, activeLoans: active.length, activeBorrowers: new Set(active.map((x) => x.l.borrowerId)).size,
    par30: outstanding ? par30Amount / outstanding : 0, par30Amount,
    arrears: active.reduce((a, x) => a + x.p.arrears, 0),
    dueNext7: { amount: due.reduce((a, x) => a + x.p.installment, 0), count: due.length },
    aging, risk, pipeline,
    collectedThisMonth: s.loans.flatMap((l) => l.payments).filter((p) => p.date.startsWith(month)).reduce((a, p) => a + p.amount, 0),
    disbursedThisMonth: s.loans.filter((l) => l.disbursedAt?.startsWith(month)).reduce((a, l) => a + l.amount, 0),
  };
}

export interface FlowPoint { key: string; label: string; range: string; a: number; b: number }

/** Money lent out vs money collected, per month. */
export function lendingFlow(loans: BankLoan[], today: string, months = 6): FlowPoint[] {
  const [y, m] = today.split('-').map(Number);
  const out: FlowPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    const key = d.toISOString().slice(0, 7);
    out.push({ key, label: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), range: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }), a: 0, b: 0 });
  }
  for (const l of loans) {
    const dm = out.find((o) => l.disbursedAt?.startsWith(o.key));
    if (dm) dm.a += l.amount;
    for (const p of l.payments) { const pm = out.find((o) => p.date.startsWith(o.key)); if (pm) pm.b += p.amount; }
  }
  return out;
}

// ---------- early warnings ----------
export type SignalType = 'late' | 'sales' | 'stale' | 'filing' | 'scam' | 'debt' | 'docs';
export interface Warning { id: string; borrowerId: string; loanId?: string; type: SignalType; severity: 'critical' | 'warning' | 'info'; title: string; detail: string }

export const SIGNAL_LABEL: Record<SignalType, string> = { late: 'Missed payment', sales: 'Sales drop', stale: 'Stale records', filing: 'Unfiled taxes', scam: 'Scam targeted', debt: 'Heavy debt', docs: 'Missing documents' };

/** Signals a loan officer should look at, across every borrower. */
export function earlyWarnings(s: Pick<BankState, 'loans' | 'borrowers'>, today: string, fmt: (n: number) => string = (n) => String(Math.round(n))): Warning[] {
  const out: Warning[] = [];
  for (const b of s.borrowers) {
    const loans = s.loans.filter((l) => l.borrowerId === b.id);
    const live = loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, today) })).filter((x) => !x.p.closed);
    for (const { l, p } of live) {
      if (p.daysLate > 0) out.push({ id: `late-${l.id}`, borrowerId: b.id, loanId: l.id, type: 'late', severity: p.daysLate > 30 ? 'critical' : 'warning', title: `${p.daysLate} days late on ${l.id}`, detail: `${fmt(p.arrears)} past due.` });
    }
    if (!live.length && !loans.some((l) => ['submitted', 'review', 'approved'].includes(l.status))) continue;
    if (b.salesTrend <= -0.2) out.push({ id: `sales-${b.id}`, borrowerId: b.id, type: 'sales', severity: b.salesTrend <= -0.35 ? 'critical' : 'warning', title: `Sales down ${Math.round(-b.salesTrend * 100)}%`, detail: 'Last month vs the 3 months before, from shared Centimo records.' });
    if (b.lastRecordDays > 14) out.push({ id: `stale-${b.id}`, borrowerId: b.id, type: 'stale', severity: 'info', title: `No records for ${b.lastRecordDays} days`, detail: 'The business may have stopped bookkeeping, or stopped trading.' });
    if (b.filingRate < 0.75) out.push({ id: `filing-${b.id}`, borrowerId: b.id, type: 'filing', severity: 'warning', title: `Only ${Math.round(b.filingRate * 100)}% of tax returns filed on time`, detail: 'Penalties can eat into the money set aside for repayments.' });
    if (b.scamIncidents > 0) out.push({ id: `scam-${b.id}`, borrowerId: b.id, type: 'scam', severity: b.scamIncidents > 2 ? 'warning' : 'info', title: `Targeted by ${b.scamIncidents} scam attempt${b.scamIncidents > 1 ? 's' : ''}`, detail: 'Blocked on the member’s phone this month. A loss would hurt repayment.' });
    const monthly = live.reduce((a, x) => a + x.p.installment, 0);
    if (monthly && b.avgMonthlyNet > 0 && monthly / b.avgMonthlyNet > 0.45) out.push({ id: `debt-${b.id}`, borrowerId: b.id, type: 'debt', severity: 'warning', title: `Repayments take ${Math.round((monthly / b.avgMonthlyNet) * 100)}% of profit`, detail: 'Above the 45% comfort line.' });
  }
  const rank = { critical: 0, warning: 1, info: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

// ---------- applications ----------
/** Can the lender trust this borrower's numbers? */
export const recordCheckOf = (b: Borrower, fmt?: (n: number) => string): RecordCheck => checkRecords(b.evidence ?? evidenceForSeed(b), b.avgMonthlySales, fmt);

export interface Assessment { score: number; band: RiskBand; installment: number; dsr: number; docsDone: number; recommendation: 'approve' | 'review' | 'decline'; reasons: string[]; records: RecordCheck }

/** Affordability and a suggested decision for an application. The officer always decides. */
export function assess(l: BankLoan, b: Borrower): Assessment {
  const installment = installmentOf(l);
  const dsr = b.avgMonthlyNet > 0 ? installment / b.avgMonthlyNet : 9;
  const docsDone = (l.docs.length) / Math.max(1, l.docs.length + l.missingDocs.length);
  const band = bandOf(b.score);
  const reasons: string[] = [];
  if (dsr > 0.45) reasons.push(`Repayment would take ${Math.round(dsr * 100)}% of monthly profit`);
  if (l.missingDocs.length) reasons.push(`Missing: ${l.missingDocs.join(', ')}`);
  if (b.salesTrend <= -0.2) reasons.push(`Sales down ${Math.round(-b.salesTrend * 100)}%`);
  if (b.filingRate < 0.75) reasons.push('Tax filings often late');
  if (!reasons.length) reasons.push('Affordable, documents complete, records up to date');
  const records = recordCheckOf(b);
  if (records.level === 'doubtful') reasons.unshift('Records look padded: verify the sales before deciding');
  else if (records.level === 'check' && reasons[0]?.startsWith('Affordable')) reasons[0] = 'Affordable and documents complete, but most sales are not proven by statements';
  let recommendation: Assessment['recommendation'] = band === 'high' && dsr > 0.45 ? 'decline' : band === 'low' && dsr <= 0.35 && !l.missingDocs.length ? 'approve' : 'review';
  // Never suggest approving on numbers that look padded.
  if (recommendation === 'approve' && records.level === 'doubtful') recommendation = 'review';
  return { score: b.score, band, installment, dsr, docsDone, recommendation, reasons, records };
}

/** Polite repayment reminder, in the borrower's language. */
export function reminderText(lang: 'en' | 'tl' | 'hil', name: string, amount: string, due: string, institution: string) {
  const first = name.split(' ')[0];
  if (lang === 'tl') return `Magandang araw, ${first}! Paalala mula sa ${institution}: ang hulog mo na ${amount} ay due sa ${due}. Salamat po! Hindi kami kailanman hihingi ng OTP o PIN.`;
  if (lang === 'hil') return `Maayong adlaw, ${first}! Pahanumdom halin sa ${institution}: ang imo hulog nga ${amount} due sa ${due}. Salamat gid! Indi kami magpangayo sang OTP ukon PIN.`;
  return `Hi ${first}, a friendly reminder from ${institution}: your repayment of ${amount} is due on ${due}. Thank you! We will never ask for your OTP or PIN.`;
}

// ---------- demo data ----------
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const PEOPLE: [string, string, string, string][] = [
  ['Marites Gonzaga', 'Gonzaga Bakeshop', 'Food & drinks', 'Jaro'],
  ['Jun Villanueva', 'JV Tricycle Parts', 'Transport & delivery', 'La Paz'],
  ['Analyn Tupas', 'Tupas Carinderia', 'Food & drinks', 'Molo'],
  ['Ramon Escarilla', 'Escarilla Hardware', 'Retail', 'Mandurriao'],
  ['Cecilia Javellana', "Cecil's Online Ukay", 'Online selling', 'Arevalo'],
  ['Dodong Salcedo', 'Salcedo Fishpond', 'Agriculture & fishing', 'Oton'],
  ['Liza Montinola', 'Liza Salon & Spa', 'Services', 'City Proper'],
  ['Arnel Defensor', 'Defensor Welding Shop', 'Construction & trades', 'Lapuz'],
  ['Joy Ledesma', 'Joy’s Sari-Sari Store', 'Retail', 'Pavia'],
  ['Elmer Sonza', 'Sonza Rice Retail', 'Retail', 'Sta. Barbara'],
  ['Grace Araneta', 'Araneta Laundry Hub', 'Services', 'Jaro'],
  ['Noel Treñas', 'Treñas Motor Repair', 'Services', 'Mandurriao'],
  ['Merlyn Abiera', 'Abiera Kakanin', 'Food & drinks', 'Leganes'],
  ['Paolo Jalandoni', 'PJ Print & Copy', 'Services', 'La Paz'],
  ['Nenita Villareal', 'Villareal Dry Goods', 'Retail', 'Molo'],
  ['Rodel Gustilo', 'Gustilo Poultry', 'Agriculture & fishing', 'Zarraga'],
  ['Shiela Palmares', 'Palmares Milk Tea', 'Food & drinks', 'City Proper'],
  ['Bong Locsin', 'Locsin Hollow Blocks', 'Construction & trades', 'San Miguel'],
  ['Trining Garin', 'Garin Native Crafts', 'Manufacturing', 'Miagao'],
  ['Kevin Lim', 'KL Phone Accessories', 'Online selling', 'Mandurriao'],
  ['Amparo Sian', 'Sian Pancit Molo House', 'Food & drinks', 'Molo'],
  ['Jessa Caram', 'Caram Fruit Stand', 'Retail', 'Jaro'],
];
const PURPOSES = ['Restock inventory', 'New oven', 'Second chest freezer', 'Motorcycle for deliveries', 'Shop renovation', 'Fishing net and pump', 'Salon chairs and dryers', 'Welding machine', 'Bulk rice purchase', 'Washing machines', 'Printer and laminator', 'Working capital for peak season'];

/** A believable demo portfolio for a small rural bank or co-op, dated relative to `today`. */
export function seedBank(today: string, institution = 'Panay Rural Bank (demo)'): BankState {
  const r = rng(20261213);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const round = (n: number, to = 1000) => Math.round(n / to) * to;
  const borrowers: Borrower[] = PEOPLE.map(([name, business, industry, place], i) => {
    const score = Math.round(520 + r() * 300);
    const sales = round(25000 + r() * 160000, 500);
    return {
      id: `B-${String(201 + i)}`, name, business, industry, location: `${place}, Iloilo`, score,
      memberSince: addDaysISO(today, -Math.round(200 + r() * 1400)),
      avgMonthlySales: sales, avgMonthlyNet: round(sales * (0.12 + r() * 0.2), 100),
      salesTrend: Math.round((r() * 0.6 - 0.38) * 100) / 100, digitalShare: Math.round(r() * 70) / 100,
      filingRate: Math.round((0.55 + r() * 0.45) * 100) / 100, lastRecordDays: r() < 0.8 ? Math.round(r() * 6) : Math.round(15 + r() * 30),
      scamIncidents: r() < 0.3 ? 1 + Math.floor(r() * 4) : 0, sharing: r() < 0.7,
    };
  });
  const loans: BankLoan[] = [];
  let n = 2040;
  const make = (b: Borrower, status: LoanStatus, ageDays: number, lateMonths = 0) => {
    const term = pick([6, 12, 12, 18, 24]);
    const amount = round(Math.min(300000, Math.max(15000, b.avgMonthlyNet * (2 + r() * 6))), 5000);
    const appliedAt = addDaysISO(today, -ageDays);
    const missing = status === 'submitted' || status === 'review' ? REQUIRED_DOCS.filter(() => r() < 0.25) : [];
    const l: BankLoan = {
      id: `PL-${n++}`, borrowerId: b.id, amount, termMonths: term, annualRate: pick([0.18, 0.2, 0.22, 0.24]), purpose: pick(PURPOSES),
      status, source: b.sharing ? 'centimo' : 'walk-in', appliedAt, docs: REQUIRED_DOCS.filter((d) => !missing.includes(d)), missingDocs: missing, payments: [],
    };
    if (status !== 'submitted' && status !== 'review') l.decidedAt = addDaysISO(appliedAt, 3 + Math.floor(r() * 5));
    if (status === 'disbursed') {
      l.disbursedAt = addDaysISO(l.decidedAt!, 2);
      const inst = Math.round(installmentOf(l) * 100) / 100;
      for (let i = 1; i <= term; i++) {
        const due = addMonthsISO(l.disbursedAt, i);
        if (due > today) break;
        const left = Math.floor(daysBetweenISO(due, today) / 30.4);
        if (left < lateMonths) break;
        l.payments.push({ date: addDaysISO(due, Math.floor(r() * 4) - 1), amount: inst });
      }
    }
    loans.push(l);
    return l;
  };
  borrowers.forEach((b, i) => {
    if (i < 15) make(b, 'disbursed', 18 + i * 14 + Math.floor(r() * 8), i === 2 ? 2 : i === 7 ? 3 : i === 11 ? 1 : 0);
    if (i === 4 || i === 9) make(b, 'disbursed', 400 + Math.floor(r() * 100));
  });
  // A couple of loans that came due in the last weeks and are not yet paid.
  const first = loans.find((l) => l.borrowerId === borrowers[5].id);
  if (first?.payments.length) first.payments.pop();
  [15, 16, 17].forEach((i) => make(borrowers[i], 'submitted', 1 + Math.floor(r() * 5)));
  [18, 19].forEach((i) => make(borrowers[i], 'review', 4 + Math.floor(r() * 6)));
  make(borrowers[0], 'review', 3);
  make(borrowers[20], 'approved', 9);
  make(borrowers[21], 'rejected', 20);
  make(borrowers[3], 'submitted', 2);
  return {
    institution, officer: '', role: 'Loan officer', setup: false, borrowers, loans, reviewedSignals: [],
    advisories: [{ id: 'adv1', date: addDaysISO(today, -9), title: 'Fake “account verification” texts', text: 'We will never send a link asking you to verify your account or enter your OTP. Delete these messages.', lang: 'English', reach: 214 }],
  };
}

/** Anonymous scam statistics for members who opted in (demo). */
export function memberProtection(borrowers: Borrower[]) {
  const targeted = borrowers.filter((b) => b.scamIncidents > 0);
  const total = targeted.reduce((a, b) => a + b.scamIncidents, 0);
  const types = [
    { type: 'OTP / account verification phishing', share: 0.38 },
    { type: 'Fake e-wallet or bank links', share: 0.24 },
    { type: '“Family emergency” money requests', share: 0.16 },
    { type: 'Fake raffles and prizes', share: 0.12 },
    { type: 'Task / investment scams', share: 0.1 },
  ].map((t) => ({ ...t, count: Math.round(total * t.share) }));
  return { members: borrowers.length, targeted: targeted.length, blocked: total, types };
}
