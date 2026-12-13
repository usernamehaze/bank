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

export function parseReceipt(text: string): ParsedReceipt {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Total: prefer explicit "TOTAL AMOUNT DUE" / "TOTAL" lines (not subtotal), take the last such amount.
  let total: number | undefined;
  const totalLines = lines.filter((l) => /\b(total|amount due|grand total|kabuuan)\b/i.test(l) && !/\b(sub\s?-?total|total (items|qty|quantity)|vat(able)?\s+sales)\b/i.test(l));
  for (const l of totalLines) {
    const amt = parseAmount(l.replace(/^.*?(total|amount due|kabuuan)/i, ''));
    if (amt !== undefined) total = amt;
  }
  if (total === undefined) {
    // Fallback: largest money-looking number with decimals.
    const all = (text.match(/\d{1,3}(?:,\d{3})*\.\d{2}/g) ?? []).map((x) => Number(x.replace(/,/g, '')));
    if (all.length) total = Math.max(...all);
  }

  // VAT amount: "VAT 12%  53.57" / "12% VAT: 53.57" — but not "VATable sales" / "VAT-exempt".
  let vat: number | undefined;
  for (const l of lines) {
    if (/\bvat\b/i.test(l) && !/vat(able|-?exempt| exempt| reg| registered|\s*zero)/i.test(l) && !/\btin\b/i.test(l)) {
      const nums = l.replace(/12\s?%/, '').match(/\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2}/g);
      if (nums) vat = Number(nums[nums.length - 1].replace(/,/g, ''));
    }
  }

  const tin = text.match(/\bTIN\s*(?:#|no\.?|:)?\s*([0-9]{3}[- ]?[0-9]{3}[- ]?[0-9]{3}(?:[- ]?[0-9]{3,5})?)/i)?.[1]?.replace(/\s/g, '-');
  const receiptNo = text.match(/\b(?:OR|SI|S\.I\.|O\.R\.|invoice|receipt)\s*(?:#|no\.?|number)?\s*:?\s*([A-Z0-9-]{3,})/i)?.[1];

  // Merchant: first line that looks like a name (letters, not an address/TIN/date line).
  const merchant = lines.find(
    (l) => /[a-z]{3,}/i.test(l) && !/\b(tin|vat|reg|tel|phone|st\.|street|brgy|barangay|city|date|time|cashier|receipt|invoice|official|sales)\b/i.test(l) && l.length <= 48,
  );

  const category = CATEGORY_HINTS.find(([re]) => re.test(text))?.[1] ?? 'Other';
  const date = parseDate(text);
  const found = [merchant, date, total].filter((x) => x !== undefined).length;

  return {
    merchant: merchant?.replace(/[^\w\s&'.,-]/g, '').trim(),
    date,
    total,
    vat: vat !== undefined && total !== undefined && vat < total ? vat : undefined,
    tin,
    receiptNo,
    category,
    confidence: found / 3,
  };
}
