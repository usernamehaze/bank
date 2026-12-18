/**
 * Turns raw OCR text from a Philippine receipt / sales invoice into structured fields.
 * OCR output is noisy, so every rule is forgiving and every field is optional.
 */

export interface ParsedReceipt {
  merchant?: string;
  date?: string; // YYYY-MM-DD
  total?: number;
  vat?: number;
  tin?: string;
  receiptNo?: string;
  category: string;
  /** The total came from a line labelled TOTAL / AMOUNT DUE (or matched cash − change). */
  totalLabeled?: boolean;
  confidence: number; // 0..1, share of key fields found
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const CATEGORY_HINTS: [RegExp, string][] = [
  [/\b(electric|power|meralco|more power|kuryente|kwh)\b/i, 'Electricity'],
  [/\b(water|tubig|metro|waterworks|water district)\b/i, 'Water'],
  [/\b(gas(oline)?|diesel|petron|shell|caltex|seaoil|phoenix|fuel|unleaded)\b/i, 'Transport'],
  [/\b(grab|jeep|tricycle|fare|toll|parking)\b/i, 'Transport'],
  [/\b(rent|lease|upa)\b/i, 'Rent'],
  [/\b(hardware|paint|nails|cement|plywood|tools?)\b/i, 'Supplies'],
  [/\b(bond paper|ballpen|office|printer|ink|packaging|plastic bags?|cups?)\b/i, 'Supplies'],
  [/\b(grocery|wholesale|supermarket|mart|trading|distributor|sari|rice|sugar|noodles|sardines|coffee|softdrinks?)\b/i, 'Inventory / restock'],
];

/** Parse "1,234.50", "1 234.50", "P1234.5", "₱ 1,234" → number. */
export function parseAmount(s: string): number | undefined {
  const m = s.replace(/[₱P]|PHP/gi, '').match(/\d{1,3}(?:[ ,]\d{3})*(?:\.\d{1,2})|\d+(?:\.\d{1,2})?/);
  if (!m) return undefined;
  const n = Number(m[0].replace(/[ ,]/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

export function parseDate(text: string): string | undefined {
  const pad = (n: number) => String(n).padStart(2, '0');
  const valid = (y: number, mo: number, d: number) =>
    y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : undefined;
  const fixYear = (y: number) => (y < 100 ? 2000 + y : y);

  // 2026-12-05 or 2026/12/05
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  // 12/05/2026 or 12-05-26 (PH receipts use MM/DD/YYYY)
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) {
    const a = +m[1], b = +m[2], y = fixYear(+m[3]);
    return a > 12 ? valid(y, b, a) : valid(y, a, b);
  }
  // Dec 5, 2026 / 5 Dec 2026
  const monthNum = (w: string) => MONTHS[w.toLowerCase().slice(0, 4)] ?? MONTHS[w.toLowerCase().slice(0, 3)];
  m = text.match(/\b([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/i);
  if (m && monthNum(m[1])) return valid(+m[3], monthNum(m[1]), +m[2]);
  m = text.match(/\b(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/i);
  if (m && monthNum(m[2])) return valid(+m[3], monthNum(m[2]), +m[1]);
  return undefined;
}

/** Fix letters OCR often reads in place of digits, but only inside number-looking words. */
export function fixDigits(line: string): string {
  // A "word" here is a run of digits and look-alike letters that is not glued to other letters.
  return line.replace(/(^|[^A-Za-z])([0-9OoQDSsIl|BZ](?:[0-9OoQDSsIl|BZ,.]|\s(?=\d))*[0-9OoQDSsIl|BZ])(?![A-Za-z])/g, (all, pre: string, tok: string) => {
    const digits = (tok.match(/\d/g) ?? []).length;
    const money = /[.,][0-9OoQDSsIl|BZ]{2}$/.test(tok); // ends like centavos: ".OO", ",5O"
    if (digits < 2 || (!money && digits < tok.replace(/[\s,.]/g, '').length * 0.6)) return all;
    return pre + tok.replace(/[OoQD]/g, '0').replace(/[Ss]/g, '5').replace(/[Il|]/g, '1').replace(/B/g, '8').replace(/Z/g, '2');
  })
    // "1 791.50" / "1791 .50" / "1791. 50" → "1791.50"; "268,00" (comma as decimal point) → "268.00"
    .replace(/(\d)\s+(\d{3}[.,]\d{2})\b/g, '$1$2').replace(/(\d)\s*\.\s+(\d{2})\b/g, '$1.$2').replace(/(\d) \.(\d{2})\b/g, '$1.$2')
    .replace(/\b(\d{1,3}(?:\.\d{3})*),(\d{2})\b(?!\d)/g, (_m, a: string, b: string) => `${a.replace(/\./g, '')}.${b}`);
}

const MONEY = /\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{2}|\d+/g;
const moneyIn = (l: string) => (l.match(MONEY) ?? []).map((x) => Number(x.replace(/,/g, ''))).filter((n) => Number.isFinite(n));
const lastMoney = (l: string) => { const m = l.match(/\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{2}/g); return m ? Number(m[m.length - 1].replace(/,/g, '')) : undefined; };

const STRONG_TOTAL = /\b(amount\s*due|amt\.?\s*due|grand\s*t[o0]ta[l1i]|t[o0]ta[l1i]\s*(amount\s*)?due|net\s*amount|kabuuan|t[o0]ta[l1i]\s*amount)\b/i;
const TOTAL = /\bt[o0]\s?t\s?a\s?[l1i|]\b/i;
const NOT_TOTAL = /\b(sub\s?-?\s?t[o0]ta[l1i]|t[o0]ta[l1i]\s*(items?|qty|quantity|disc)|vat\s*-?able|vat\s*exempt|zero\s*rated)\b/i;

export function parseReceipt(raw: string): ParsedReceipt {
  const lines = raw.split(/\r?\n/).map((l) => fixDigits(l.trim())).filter(Boolean);
  const text = lines.join('\n');

  // Total: the amount on (or right after) a TOTAL / AMOUNT DUE line. "Amount due" beats a plain "total".
  let total: number | undefined, totalLabeled = false, strength = 0;
  lines.forEach((l, i) => {
    if (NOT_TOTAL.test(l)) return;
    const st = STRONG_TOTAL.test(l) ? 2 : TOTAL.test(l) ? 1 : 0;
    if (!st) return;
    const after = l.replace(/^.*?(due|amount|t[o0]\s?t\s?a\s?[l1i|]|kabuuan)/i, '');
    let amt = lastMoney(after);
    if (amt === undefined && lines[i + 1] && !/[a-z]{3,}/i.test(lines[i + 1])) amt = lastMoney(lines[i + 1]);
    if (amt !== undefined && amt > 0 && st >= strength) { total = amt; totalLabeled = true; strength = st; }
  });
  // Check against cash paid minus change, when both are there.
  const cashLine = lines.find((l) => /\b(cash|tendered|amount\s*paid|bayad)\b/i.test(l) && !/change/i.test(l));
  const changeLine = lines.find((l) => /\b(change|sukli)\b/i.test(l));
  const cash = cashLine ? lastMoney(cashLine) : undefined, change = changeLine ? lastMoney(changeLine) : undefined;
  if (!totalLabeled && cash !== undefined && change !== undefined && cash > change) { total = Math.round((cash - change) * 100) / 100; totalLabeled = true; }
  // Cross-check with the receipt's own maths (subtotal, VATable sales + VAT, cash − change).
  // A blurry digit (0 read as 8 or 6) makes the total disagree; the value most sources agree on wins.
  const labelled = (re: RegExp) => { const l = lines.find((x) => re.test(x)); return l ? lastMoney(l) : undefined; };
  const sub = labelled(/\bsub\s?-?\s?t[o0]ta[l1i]\b/i);
  const vatable = labelled(/\bvat\s*-?able\b/i);
  const vatAmt = (() => { const l = lines.find((x) => /\bvat\b/i.test(x) && !/vat\s*-?able|exempt|reg|zero|\btin\b/i.test(x)); return l ? lastMoney(l.replace(/12\s?%/, '')) : undefined; })();
  const sources: number[] = [];
  if (total !== undefined && totalLabeled) sources.push(total);
  if (cash !== undefined && change !== undefined && cash > change) sources.push(Math.round((cash - change) * 100) / 100);
  if (sub !== undefined) sources.push(sub);
  if (vatable !== undefined && vatAmt !== undefined) sources.push(Math.round((vatable + vatAmt) * 100) / 100);
  if (sources.length >= 2) {
    const votes = sources.map((v) => sources.filter((w) => Math.abs(w - v) < 0.02).length);
    const most = Math.max(...votes);
    if (most >= 2) { const agreed = sources[votes.indexOf(most)]; if (total === undefined || Math.abs(total - agreed) >= 0.02) { total = agreed; totalLabeled = true; } }
  }
  if (total === undefined) {
    // Fallback: largest money-looking number with centavos, skipping cash paid and change.
    const all = lines.filter((l) => !/\b(cash|tendered|change|sukli|tin|tel|no\.?|#)\b/i.test(l)).flatMap((l) => (l.match(/\d{1,3}(?:,\d{3})*\.\d{2}/g) ?? []).map((x) => Number(x.replace(/,/g, ''))));
    if (all.length) total = Math.max(...all);
  }
  void moneyIn;

  // VAT amount: "VAT 12%  53.57" / "12% VAT: 53.57" — but not "VATable sales" / "VAT-exempt".
  let vat: number | undefined;
  for (const l of lines) {
    if (/\bvat\b/i.test(l) && !/vat(able|-?exempt| exempt| reg| registered|\s*zero)/i.test(l) && !/\btin\b/i.test(l)) {
      const nums = l.replace(/12\s?%/, '').match(/\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2}/g);
      if (nums) vat = Number(nums[nums.length - 1].replace(/,/g, ''));
    }
  }

  const tin = text.match(/\bTIN\s*(?:#|no\.?|:)?\s*([0-9]{3}[- ]?[0-9]{3}[- ]?[0-9]{3}(?:[- ]?[0-9]{3,5})?)/i)?.[1]?.replace(/\s/g, '-');
  const receiptNo = text.match(/\b(?:OR|SI|S\.I\.|O\.R\.|invoice|receipt)\s*(?:#|no\.?|number)?\s*:?\s*([A-Z0-9-]*\d[A-Z0-9-]*)/i)?.[1];
  const receiptNoOk = receiptNo && receiptNo.replace(/\D/g, '').length >= 3 ? receiptNo : undefined;

  // Merchant: first line that looks like a name (letters, not an address/TIN/date line).
  const looksLikeName = (l: string) => {
    const letters = (l.match(/[a-z]/gi) ?? []).length;
    const words = (l.match(/[a-z]{3,}/gi) ?? []);
    return letters >= l.replace(/\s/g, '').length * 0.7 && words.length >= 1 && words.join('').length >= 5 && l.length <= 48
      && !/\b(tin|vat|reg|tel|phone|st\.|street|brgy|barangay|city|date|time|cashier|receipt|invoice|official|sales|thank)\b/i.test(l);
  };
  const merchant = lines.slice(0, 6).find(looksLikeName) ?? lines.find(looksLikeName);

  const category = CATEGORY_HINTS.find(([re]) => re.test(text))?.[1] ?? 'Other';
  const date = parseDate(text);
  const found = [merchant, date, total].filter((x) => x !== undefined).length;

  return {
    merchant: merchant?.replace(/[^\w\s&'.,-]/g, '').trim(),
    date,
    total,
    totalLabeled,
    vat: vat !== undefined && total !== undefined && vat < total ? vat : undefined,
    tin,
    receiptNo: receiptNoOk,
    category,
    confidence: found / 3,
  };
}
