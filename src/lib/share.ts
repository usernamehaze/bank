/**
 * Consent-based data sharing with lenders.
 * The owner picks exactly which parts of their records to share and for how long; Centimo packs that into a
 * self-contained, compressed link. The lender sees a report with the score, statements, tax history and
 * early-warning signals. A fingerprint shown on both sides lets the lender confirm (by phone/in person) that the
 * report is exactly what the owner generated.
 *
 * Limits of a no-backend design, stated honestly in the UI: expiry is enforced by the viewer page, and "revoke"
 * cannot recall a link already sent. A production version would serve the report from a server that checks consent.
 */
import { evidenceFromEntries, type RecordEvidence } from './recordCheck';
import type { AppState, Consent, ShareScope } from './types';
import { scoreBusiness } from './creditScore';
import { monthlySummaries } from './finance';
import { balanceSheet, profitLoss } from './statements';
import { aging, invoiceBalance } from './invoices';
import { inventoryValue, lowStock, retailValue } from './inventory';
import { buildSchedule, compliance, filingStatus } from './filing';
import { isPH, jurisdictionOf } from './jurisdictions';
import { moneyFormatters } from './format';

export const SCOPES: { id: ShareScope; label: string; detail: string; defaultOn: boolean }[] = [
  { id: 'score', label: 'Credit score & factors', detail: 'Your Centimo score, grade, and what drives it', defaultOn: true },
  { id: 'statements', label: 'Financial statements', detail: 'Profit & loss (last 12 months) and balance sheet', defaultOn: true },
  { id: 'sales', label: 'Monthly sales trend', detail: 'Sales, expenses and digital-payment share per month', defaultOn: true },
  { id: 'tax', label: 'Tax filing history', detail: 'Which returns you filed and paid, and when', defaultOn: true },
  { id: 'receivables', label: 'Receivables (utang) summary', detail: 'Totals by how late they are — no customer names', defaultOn: false },
  { id: 'inventory', label: 'Inventory summary', detail: 'Stock value and low-stock count', defaultOn: false },
  { id: 'transactions', label: 'Transactions (last 90 days)', detail: 'Every sale and expense line — most detailed, share only if asked', defaultOn: false },
];

export const LENDERS = [
  'Panay Rural Bank (demo)',
  'Visayas Microfinance Cooperative (demo)',
  'Iloilo Community Savings Bank (demo)',
  'Kabuhayan Lending Corp. (demo)',
];

export interface Snapshot {
  v: 1;
  id: string;
  lender: string;
  purpose: string;
  scopes: ShareScope[];
  createdAt: string;
  expiresAt: string;
  business: {
    name: string;
    owner: string;
    type: string;
    location: string;
    monthsOperating: number;
    existingMonthlyDebt: number;
    firstRecord?: string;
    lastRecord?: string;
    tinOnFile: boolean;
    country?: string;
    currency?: string;
  };
  /** Proof behind the records and signs of padding, for the lender's record check. */
  records?: RecordEvidence;
  score?: {
    score: number;
    grade: string;
    avgMonthlySales: number;
    avgMonthlyNet: number;
    affordableMonthlyPayment: number;
    recommendedLoan: number;
    monthsOfRecords: number;
    factors: { label: string; weight: number; score: number; detail: string }[];
  };
  statements?: {
    from: string;
    to: string;
    revenue: number;
    costOfSales: number;
    grossProfit: number;
    expenses: number;
    netIncome: number;
    netMargin: number;
    assets: { label: string; amount: number }[];
    totalAssets: number;
    totalLiabilities: number;
    equity: number;
  };
  sales?: { month: string; sales: number; expenses: number; digital: number }[];
  tax?: {
    option: string;
    vatRegistered: boolean;
    returns: { form: string; period: string; dueDate: string; status: string; filedAt?: string; paidAt?: string; payable: number }[];
    filed: number;
    onTime: number;
    late: number;
    overdue: number;
    onTimeRate: number;
  };
  receivables?: { current: number; d1_30: number; d31_60: number; d60plus: number; total: number; openCount: number };
  inventory?: { items: number; costValue: number; retailValue: number; lowStock: number };
  transactions?: [string, 'sale' | 'expense', number, string, string][];
}

const isoDate = (iso: string) => iso.slice(0, 10);
const addDays = (date: string, days: number) => {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function buildSnapshot(
  state: AppState,
  o: { scopes: ShareScope[]; lender: string; purpose: string; days: number; now?: Date; id?: string },
): Snapshot {
  const now = o.now ?? new Date();
  const today = isoDate(now.toISOString());
  const has = (s: ShareScope) => o.scopes.includes(s);
  const dates = state.entries.map((e) => e.date).sort();
  const snap: Snapshot = {
    v: 1,
    id: o.id ?? Math.random().toString(36).slice(2, 10),
    lender: o.lender,
    purpose: o.purpose,
    scopes: SCOPES.map((s) => s.id).filter(has),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + o.days * 86_400_000).toISOString(),
    business: {
      name: state.profile.businessName,
      owner: state.profile.owner,
      type: state.profile.businessType,
      location: state.profile.location,
      monthsOperating: state.profile.monthsOperating,
      existingMonthlyDebt: state.profile.existingMonthlyDebt,
      firstRecord: dates[0],
      lastRecord: dates[dates.length - 1],
      tinOnFile: Boolean(state.tax.tin?.trim()),
      country: state.tax.country ?? 'PH',
      currency: state.tax.currency ?? jurisdictionOf(state.tax.country).currency,
    },
  };

  if (has('score')) {
    const r = scoreBusiness(state.profile, state.entries);
    snap.score = {
      score: r.score, grade: r.grade, avgMonthlySales: Math.round(r.avgMonthlySales), avgMonthlyNet: Math.round(r.avgMonthlyNet),
      affordableMonthlyPayment: Math.round(r.affordableMonthlyPayment), recommendedLoan: Math.round(r.recommendedLoan), monthsOfRecords: r.monthsOfRecords,
      factors: r.factors.map((f) => ({ label: f.label, weight: f.weight, score: Math.round(f.score * 100) / 100, detail: f.detail })),
    };
    // Always sent with the score, so a lender can see how much of it is proven.
    snap.records = evidenceFromEntries(state.entries, state.bankFeed ?? [], today);
  }
  if (has('statements')) {
    const from = addDays(today, -365);
    const pl = profitLoss(state.entries, from, today);
    const bs = balanceSheet(state);
    snap.statements = {
      from: dates[0] && dates[0] > from ? dates[0] : from, to: today,
      revenue: Math.round(pl.totalRevenue), costOfSales: Math.round(pl.costOfSales), grossProfit: Math.round(pl.grossProfit),
      expenses: Math.round(pl.totalExpenses), netIncome: Math.round(pl.netIncome), netMargin: Math.round(pl.netMargin * 1000) / 1000,
      assets: bs.assets.map((a) => ({ label: a.label, amount: Math.round(a.amount) })),
      totalAssets: Math.round(bs.totalAssets), totalLiabilities: Math.round(bs.totalLiabilities), equity: Math.round(bs.equity),
    };
  }
  if (has('sales')) {
    snap.sales = monthlySummaries(state.entries).slice(-12).map((m) => ({
      month: m.month, sales: Math.round(m.sales), expenses: Math.round(m.expenses), digital: Math.round(m.digitalSales),
    }));
  }
  if (has('tax')) {
    const year = now.getFullYear();
    const schedule = [...buildSchedule(state.entries, state.tax, state.certificates, year - 1), ...buildSchedule(state.entries, state.tax, state.certificates, year)]
      .filter((r) => r.to < today || state.filings.some((f) => f.key === r.key));
    // Only count years the business has records or filings for.
    const firstYear = Math.min(...[dates[0], ...state.filings.map((f) => f.filedAt)].filter(Boolean).map((d) => Number(d!.slice(0, 4))), year);
    const relevant = schedule.filter((r) => Number(r.from.slice(0, 4)) >= firstYear);
    const c = compliance(relevant, state.filings, today);
    snap.tax = {
      option: state.tax.incomeTaxOption,
      vatRegistered: state.tax.vatRegistered,
      returns: relevant.map((r) => {
        const rec = state.filings.find((f) => f.key === r.key);
        return { form: r.form, period: r.period, dueDate: r.dueDate, status: filingStatus(r, rec, today), filedAt: rec?.filedAt, paidAt: rec?.paidAt, payable: Math.round(rec?.payable ?? r.payable) };
      }),
      ...c,
      onTimeRate: Math.round(c.onTimeRate * 100) / 100,
    };
  }
  if (has('receivables')) {
    const a = aging(state.invoices, today);
    snap.receivables = { ...a, openCount: state.invoices.filter((i) => invoiceBalance(i) > 0).length };
  }
  if (has('inventory')) {
    snap.inventory = {
      items: state.products.length, costValue: Math.round(inventoryValue(state.products)),
      retailValue: Math.round(retailValue(state.products)), lowStock: lowStock(state.products).length,
    };
  }
  if (has('transactions')) {
    const from = addDays(today, -90);
    snap.transactions = state.entries
      .filter((e) => e.date >= from && e.date <= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [e.date, e.type, e.amount, e.category, e.method]);
  }
  return snap;
}

// ---------- Encoding: JSON → deflate-raw → base64url ----------

const toB64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Short human-checkable fingerprint of the exact report contents, e.g. "7F3A-09C2-B41D". */
export async function fingerprintOf(json: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json)));
  const hex = [...hash.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

export async function encodeSnapshot(snap: Snapshot): Promise<{ token: string; fingerprint: string }> {
  const json = JSON.stringify(snap);
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return { token: toB64Url(packed), fingerprint: await fingerprintOf(json) };
}

export async function decodeSnapshot(token: string): Promise<{ snap: Snapshot; fingerprint: string } | null> {
  try {
    const json = new TextDecoder().decode(await pipe(fromB64Url(token.trim()), new DecompressionStream('deflate-raw')));
    const snap = JSON.parse(json) as Snapshot;
    if (snap?.v !== 1 || !snap.business || !Array.isArray(snap.scopes)) return null;
    return { snap, fingerprint: await fingerprintOf(json) };
  } catch {
    return null;
  }
}

/** Pull the token out of a full link, a "#/lender?d=" fragment, or a bare token. */
export function tokenFromInput(input: string): string {
  const s = input.trim();
  const m = s.match(/[?&]d=([A-Za-z0-9_-]+)/);
  return m ? m[1] : s;
}

export const shareLink = (token: string, base = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '') => `${base}#/lender?d=${token}`;

export type ConsentStatus = 'active' | 'expired' | 'revoked';
export function consentStatus(c: Pick<Consent, 'expiresAt' | 'revokedAt'>, now = new Date()): ConsentStatus {
  if (c.revokedAt) return 'revoked';
  return now.toISOString() > c.expiresAt ? 'expired' : 'active';
}

export const isExpired = (snap: Snapshot, now = new Date()) => now.toISOString() > snap.expiresAt;

// ---------- Lender analysis ----------

export interface Signal {
  kind: 'warning' | 'positive' | 'info';
  title: string;
  detail: string;
}


/** Early-warning and strength signals a credit officer would look for, computed only from what was shared. */
export function analyzeSnapshot(snap: Snapshot): Signal[] {
  const out: Signal[] = [];
  const j = jurisdictionOf(snap.business.country);
  const peso = moneyFormatters(snap.business.currency ?? j.currency, j.locale).m0;
  const asOf = isoDate(snap.createdAt);
  const currentMonth = asOf.slice(0, 7);

  if (snap.business.lastRecord) {
    const stale = (new Date(asOf).getTime() - new Date(snap.business.lastRecord).getTime()) / 86_400_000;
    if (stale > 14) out.push({ kind: 'warning', title: 'Records not updated recently', detail: `Last entry was ${Math.round(stale)} days before this report. Recent activity is not visible.` });
  }

  const full = (snap.sales ?? []).filter((m) => m.month < currentMonth);
  let avgSales = snap.score?.avgMonthlySales ?? 0;
  if (full.length >= 4) {
    const last = full[full.length - 1];
    const prior = full.slice(-4, -1);
    const base = prior.reduce((a, m) => a + m.sales, 0) / prior.length;
    avgSales = avgSales || base;
    const change = base ? (last.sales - base) / base : 0;
    if (change <= -0.2) out.push({ kind: 'warning', title: 'Sales dropped', detail: `Last full month's sales were ${Math.round(-change * 100)}% below the prior 3-month average (${peso(last.sales)} vs ${peso(base)}).` });
    else if (change >= 0.1) out.push({ kind: 'positive', title: 'Sales growing', detail: `Last full month was ${Math.round(change * 100)}% above the prior 3-month average.` });
  } else if (snap.sales) {
    out.push({ kind: 'info', title: 'Short sales history', detail: `Only ${full.length} full month(s) of records. Trends are less reliable.` });
  }
  if (snap.sales?.length) {
    const tot = snap.sales.reduce((a, m) => a + m.sales, 0);
    const dig = snap.sales.reduce((a, m) => a + m.digital, 0);
    if (!avgSales && full.length) avgSales = full.reduce((a, m) => a + m.sales, 0) / full.length;
    if (tot && dig / tot >= 0.4) out.push({ kind: 'positive', title: 'Strong digital payment trail', detail: `${Math.round((dig / tot) * 100)}% of sales are e-wallet or bank payments, which can be checked against statements.` });
  }

  if (snap.statements) {
    const s = snap.statements;
    if (s.netIncome < 0) out.push({ kind: 'warning', title: 'Operating at a loss', detail: `Net income for the period is ${peso(s.netIncome)}.` });
    else if (s.netMargin >= 0.1) out.push({ kind: 'positive', title: 'Healthy profit margin', detail: `Net margin of ${Math.round(s.netMargin * 100)}% over the period.` });
    if (s.totalAssets && s.totalLiabilities / s.totalAssets > 0.6) out.push({ kind: 'warning', title: 'High leverage', detail: `Liabilities are ${Math.round((s.totalLiabilities / s.totalAssets) * 100)}% of assets.` });
  }

  const net = snap.score?.avgMonthlyNet;
  if (net !== undefined && snap.business.existingMonthlyDebt > 0) {
    const burden = net > 0 ? snap.business.existingMonthlyDebt / net : Infinity;
    if (burden > 0.35) out.push({ kind: 'warning', title: 'Existing debt is heavy', detail: `Current loan payments (${peso(snap.business.existingMonthlyDebt)}/mo) take ${net > 0 ? Math.round(burden * 100) + '%' : 'more than all'} of average monthly profit.` });
  }

  if (snap.receivables) {
    const r = snap.receivables;
    const overdue = r.d1_30 + r.d31_60 + r.d60plus;
    if (avgSales && overdue > avgSales * 0.3) out.push({ kind: 'warning', title: 'Large overdue receivables', detail: `${peso(overdue)} in overdue utang/invoices — over 30% of a typical month's sales.` });
    if (r.d60plus > 0) out.push({ kind: 'info', title: 'Some receivables over 60 days late', detail: `${peso(r.d60plus)} may not be collectible.` });
  }

  if (snap.inventory && snap.inventory.items && snap.inventory.lowStock / snap.inventory.items > 0.3) {
    out.push({ kind: 'warning', title: 'Many items low on stock', detail: `${snap.inventory.lowStock} of ${snap.inventory.items} products are at or below reorder level — possible cash squeeze, or a need for working capital.` });
  }

  if (snap.tax) {
    const t = snap.tax;
    if (t.overdue > 0) out.push({ kind: 'warning', title: 'Unfiled tax returns', detail: `${t.overdue} return(s) past due and not yet filed. Penalties may accrue.` });
    if (t.filed >= 2 && t.late === 0 && t.overdue === 0) out.push({ kind: 'positive', title: 'Files taxes on time', detail: `All ${t.filed} returns due so far were filed on or before the deadline.` });
    else if (t.late > 0) out.push({ kind: 'info', title: 'Some returns filed late', detail: `${t.late} of ${t.filed} filed returns were late.` });
  }
  if (!snap.business.tinOnFile) out.push({ kind: 'info', title: 'No tax ID recorded in the app', detail: isPH(snap.business.country) ? 'Ask for the BIR Certificate of Registration (Form 2303) to confirm registration.' : `Ask for proof of registration with ${j.authority}.` });

  return out;
}
