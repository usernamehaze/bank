/**
 * Record check: can a lender trust the numbers a business typed in?
 *
 * Centimo's score is built from records the owner keeps, so an owner could pad them before
 * applying. This check looks for proof and for the usual signs of padding, and says it plainly:
 *  - how much of the sales is proven by bank or e-wallet statements,
 *  - how much was rung up at the till as it happened (POS),
 *  - signs of padding: a jump in sales just before applying, "paid by GCash" sales that never
 *    reached the GCash statement, more sales than the stock bought could explain, round
 *    made-up amounts, the same daily total copied day after day, too few months of records.
 * Every flag says what to ask the borrower for. The officer decides; this never declines anyone.
 */
import type { BankTxn, Entry } from './types';

export interface RecordEvidence {
  /** Share of reported sales matched to an imported bank or e-wallet statement line (0..1). */
  verifiedShare: number;
  /** Share of sales rung up at the till (POS) when they happened (0..1). */
  tillShare: number;
  /** Share of sales paid by e-wallet or bank, as reported (0..1). */
  digitalShare: number;
  /** Reported e-wallet/bank sales ÷ money that actually came in on the statements. Null: no statements. */
  statementGap: number | null;
  /** Sales in the month before applying ÷ the 3 months before that. */
  spike: number;
  /** (Sales − stock bought) ÷ sales. Null: no stock purchases recorded. */
  impliedMargin: number | null;
  /** Share of hand-typed sales that are suspiciously round (₱1,000, ₱5,500…). */
  roundShare: number;
  /** Share of days whose total is exactly the same as another day's. */
  repeatShare: number;
  /** Months that have records. */
  months: number;
}

export type TrustLevel = 'verified' | 'check' | 'doubtful';

export interface RecordFlag {
  id: string;
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  /** What to ask the borrower for. */
  ask: string;
}

export interface RecordCheck {
  /** 0..100: how far the numbers can be trusted. */
  trust: number;
  level: TrustLevel;
  label: string;
  summary: string;
  /** Monthly sales split three ways. */
  proven: number;
  typed: number;
  doubtful: number;
  /** Sales a lender can count on: proven, plus 60% of typed, nothing doubtful. */
  countable: number;
  flags: RecordFlag[];
  evidence: RecordEvidence;
}

export const TRUST_LABEL: Record<TrustLevel, string> = {
  verified: 'Backed by statements',
  check: 'Partly proven — check first',
  doubtful: 'Numbers look padded',
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function checkRecords(e: RecordEvidence, avgMonthlySales: number, fmt: (n: number) => string = (n) => String(Math.round(n))): RecordCheck {
  const flags: RecordFlag[] = [];
  let trust = 40 + 40 * clamp(e.verifiedShare) + 20 * clamp(e.tillShare);

  if (e.statementGap !== null && e.statementGap > 1.3) {
    trust -= 25;
    flags.push({ id: 'gap', severity: 'high', title: '“Paid by GCash/bank” sales that never arrived',
      detail: `They recorded ${e.statementGap > 9 ? 'far' : `${e.statementGap.toFixed(1)}×`} more e-wallet and bank sales than actually came into their accounts. Money that was really paid digitally always shows on the statement.`,
      ask: 'Ask for the full e-wallet and bank statements for the same months and compare them line by line.' });
  }
  if (e.spike >= 1.5) {
    trust -= 20;
    flags.push({ id: 'spike', severity: 'high', title: 'Sales jumped right before applying',
      detail: `Sales in the month before the application were ${pct(e.spike - 1)} higher than the 3 months before. Real businesses rarely grow that fast in one month; padding often starts just before applying.`,
      ask: 'Ask what changed (new product, season, big order) and for proof: supplier receipts or a buyer’s purchase order.' });
  } else if (e.spike >= 1.25) {
    trust -= 8;
    flags.push({ id: 'spike', severity: 'medium', title: 'Sales rose before applying',
      detail: `Sales were ${pct(e.spike - 1)} above the usual level in the month before applying.`,
      ask: 'Ask what drove the increase; use the earlier months to judge affordability.' });
  }
  if (e.impliedMargin !== null && e.impliedMargin > 0.6) {
    trust -= 20;
    flags.push({ id: 'margin', severity: 'high', title: 'More sales than the stock bought can explain',
      detail: `After paying for stock they would keep ${pct(e.impliedMargin)} of every sale. A sari-sari store usually keeps 10–30%. Either sales are inflated or stock purchases are missing.`,
      ask: 'Ask for supplier receipts for the same months.' });
  } else if (e.impliedMargin !== null && e.impliedMargin > 0.45) {
    trust -= 8;
    flags.push({ id: 'margin', severity: 'medium', title: 'High margin for this kind of business',
      detail: `They would keep ${pct(e.impliedMargin)} of each sale after stock, higher than usual.`,
      ask: 'Check a few supplier receipts.' });
  } else if (e.impliedMargin === null && e.months >= 2) {
    trust -= 6;
    flags.push({ id: 'nostock', severity: 'medium', title: 'No stock purchases recorded',
      detail: 'They record sales but never buying stock, so sales can’t be checked against what they bought.',
      ask: 'Ask for supplier receipts or a restocking list.' });
  }
  if (e.repeatShare > 0.3) {
    trust -= 15;
    flags.push({ id: 'repeat', severity: e.repeatShare > 0.5 ? 'high' : 'medium', title: 'The same daily total, day after day',
      detail: `${pct(e.repeatShare)} of days have exactly the same total as another day. Real sales vary; copied amounts suggest the records were filled in later.`,
      ask: 'Ask to see the store’s own notebook or POS history for a few of those days.' });
  }
  if (e.roundShare > 0.5) {
    trust -= 12;
    flags.push({ id: 'round', severity: 'medium', title: 'Mostly round, typed-in amounts',
      detail: `${pct(e.roundShare)} of hand-typed sales are round numbers like ₱1,000 or ₱5,500. Real takings are rarely that tidy.`,
      ask: 'Ask for a week of receipts or POS records.' });
  }
  if (e.months < 3) {
    trust -= 10;
    flags.push({ id: 'short', severity: 'medium', title: 'Less than 3 months of records',
      detail: `Only ${e.months} month${e.months === 1 ? '' : 's'} of records — too short to see a pattern.`,
      ask: 'Ask for older records (a notebook is fine) or wait for more history.' });
  }
  if (e.verifiedShare < 0.15 && e.tillShare < 0.15) {
    flags.push({ id: 'unproven', severity: 'medium', title: 'Almost nothing is proven',
      detail: 'Nearly every sale was typed in by the owner, with no statement or till record to back it.',
      ask: 'Ask them to import their e-wallet or bank statement in Centimo, or to use Sell (POS) for a few weeks.' });
  }

  trust = Math.round(clamp(trust, 0, 100));
  const high = flags.some((f) => f.severity === 'high');
  // "Padded" needs a real sign of padding, not just missing proof: a cash-only store that typed honest numbers is "check".
  const highs = flags.filter((f) => f.severity === 'high').length;
  const level: TrustLevel = trust >= 70 && !high ? 'verified' : highs >= 2 || (highs >= 1 && trust < 45) ? 'doubtful' : 'check';

  const S = Math.max(0, avgMonthlySales);
  const proven = S * clamp(e.verifiedShare);
  let doubtful = 0;
  if (e.spike >= 1.25) doubtful += S * ((e.spike - 1) / e.spike);
  if (e.statementGap !== null && e.statementGap > 1.3) doubtful += S * e.digitalShare * (1 - 1 / e.statementGap);
  doubtful = Math.min(doubtful, S - proven);
  const typed = Math.max(0, S - proven - doubtful);
  const countable = proven + typed * 0.6;

  const summary = level === 'verified'
    ? `${pct(e.verifiedShare)} of sales match their bank or e-wallet statements${e.tillShare > 0.15 ? ` and ${pct(e.tillShare)} were rung up at the till` : ''}. No signs of padding.`
    : level === 'doubtful'
      ? `Only ${pct(e.verifiedShare)} of sales can be proven, and there ${highs === 1 ? 'is 1 sign' : `are ${highs} signs`} of padding. Count on about ${fmt(countable)} a month, not ${fmt(S)}.`
      : `${pct(e.verifiedShare)} of sales are proven by statements; the rest was typed in by the owner. Check the points below before approving.`;

  return { trust, level, label: TRUST_LABEL[level], summary, proven, typed, doubtful, countable, flags, evidence: e };
}

// ---------- from a business's own Centimo records ----------
const monthOf = (d: string) => d.slice(0, 7);
const prevMonth = (m: string, n = 1) => { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 - n, 1)); return d.toISOString().slice(0, 7); };
const STOCK = /inventory|restock|stock|supplies|goods|purchase/i;

export function evidenceFromEntries(entries: Entry[], bankFeed: BankTxn[], today: string, appliedAt?: string): RecordEvidence {
  const end = appliedAt ?? today;
  const startD = new Date(Date.parse(end) - 92 * 86_400_000).toISOString().slice(0, 10);
  const inWin = (d: string) => d >= startD && d <= end;
  const sales = entries.filter((x) => x.type === 'sale' && inWin(x.date));
  const total = sales.reduce((a, x) => a + x.amount, 0) || 1;

  // proven: linked to, or matching, a money-in line on an imported statement
  const linked = new Set(bankFeed.map((t) => t.entryId).filter(Boolean));
  const inflows = bankFeed.filter((t) => t.amount > 0 && inWin(t.date));
  const used = new Set<string>();
  let verified = 0;
  for (const s of sales) {
    if (linked.has(s.id)) { verified += s.amount; continue; }
    const m = inflows.find((t) => !used.has(t.id) && Math.abs(t.amount - s.amount) <= 1 && Math.abs(Date.parse(t.date) - Date.parse(s.date)) <= 2 * 86_400_000);
    if (m) { used.add(m.id); verified += s.amount; }
  }
  const till = sales.filter((x) => x.note?.startsWith('POS')).reduce((a, x) => a + x.amount, 0);
  const digital = sales.filter((x) => x.method !== 'cash').reduce((a, x) => a + x.amount, 0);
  const inflowTotal = inflows.reduce((a, t) => a + t.amount, 0);
  const covered = (xs: BankTxn[]) => { const ds = xs.map((t) => Date.parse(t.date)); return (Math.max(...ds) - Math.min(...ds)) / 86_400_000; };
  const manual = sales.filter((x) => !x.note?.startsWith('POS'));
  const round = manual.filter((x) => x.amount >= 1000 && x.amount % 500 === 0).length;

  const byDay = new Map<string, number>();
  sales.forEach((x) => byDay.set(x.date, (byDay.get(x.date) ?? 0) + x.amount));
  const totals = [...byDay.values()].map((v) => Math.round(v));
  const counts = new Map<number, number>();
  totals.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  const repeated = totals.filter((v) => (counts.get(v) ?? 0) > 1).length;

  const allSales = entries.filter((x) => x.type === 'sale');
  const m0 = prevMonth(monthOf(end));
  const monthSales = (m: string) => allSales.filter((x) => monthOf(x.date) === m).reduce((a, x) => a + x.amount, 0);
  const base = [1, 2, 3].map((n) => monthSales(prevMonth(m0, n)));
  const baseAvg = base.reduce((a, v) => a + v, 0) / 3;
  const spike = baseAvg > 0 ? monthSales(m0) / baseAvg : 1;

  const stock = entries.filter((x) => x.type === 'expense' && inWin(x.date) && STOCK.test(x.category)).reduce((a, x) => a + x.amount, 0);
  return {
    verifiedShare: verified / total,
    tillShare: till / total,
    digitalShare: digital / total,
    // Only compare when the imported statements cover the period (enough lines over at least a month).
    statementGap: inflows.length >= 5 && inflowTotal > 0 && covered(inflows) >= 30 ? digital / inflowTotal : null,
    spike: Math.round(spike * 100) / 100,
    impliedMargin: stock > 0 ? (total - stock) / total : null,
    roundShare: manual.length ? round / manual.length : 0,
    repeatShare: totals.length >= 5 ? repeated / totals.length : 0,
    months: new Set(entries.map((x) => monthOf(x.date))).size,
  };
}

// ---------- demo borrowers ----------
function hashRng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

/** Planted cases so the demo shows what padding looks like. */
const PLANTED: Record<string, Partial<RecordEvidence>> = {
  'B-217': { verifiedShare: 0.08, tillShare: 0.02, statementGap: 1.9, spike: 1.85, impliedMargin: 0.68, roundShare: 0.7, repeatShare: 0.42 },
  'B-220': { verifiedShare: 0.28, tillShare: 0.1, statementGap: 1.1, spike: 1.32, impliedMargin: 0.52, roundShare: 0.58 },
};

/** Evidence for a demo borrower, made up but steady (same every time for the same id). */
export function evidenceForSeed(b: { id: string; sharing: boolean; digitalShare: number; salesTrend: number; memberSince: string }): RecordEvidence {
  const r = hashRng(b.id);
  const centimo = b.sharing;
  const e: RecordEvidence = {
    verifiedShare: centimo ? 0.45 + r() * 0.45 : 0.03 + r() * 0.12,
    tillShare: centimo ? 0.15 + r() * 0.4 : 0,
    digitalShare: b.digitalShare,
    statementGap: centimo ? Math.round((0.95 + r() * 0.2) * 100) / 100 : null,
    spike: Math.round((0.9 + r() * 0.25 + Math.max(0, b.salesTrend) * 0.3) * 100) / 100,
    impliedMargin: Math.round((0.15 + r() * 0.25) * 100) / 100,
    roundShare: Math.round((centimo ? r() * 0.3 : 0.3 + r() * 0.3) * 100) / 100,
    repeatShare: Math.round(r() * 0.15 * 100) / 100,
    months: centimo ? 6 + Math.floor(r() * 18) : 1 + Math.floor(r() * 3),
  };
  return { ...e, ...PLANTED[b.id] };
}
