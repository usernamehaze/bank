/** Money formatting follows the business's currency (set from the tax country). Defaults to Philippine pesos. */
export function moneyFormatters(currency = 'PHP', locale = 'en-PH') {
  const opts = { style: 'currency', currency, currencyDisplay: 'narrowSymbol' } as const;
  const f0 = new Intl.NumberFormat(locale, { ...opts, maximumFractionDigits: 0 });
  const f2 = new Intl.NumberFormat(locale, { ...opts, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const symbol = f0.formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency;
  return { m0: (n: number) => f0.format(Math.round(n) + 0), m2: (n: number) => f2.format(n + 0), symbol };
}

let money = moneyFormatters();
let currentKey = 'PHP|en-PH';
export function setCurrency(currency: string, locale: string) {
  const key = `${currency}|${locale}`;
  if (key === currentKey) return;
  currentKey = key;
  money = moneyFormatters(currency, locale);
}

/** Whole-unit amount in the current currency (name kept from the peso-only version). */
export const php = (n: number) => money.m0(n);
export const php2 = (n: number) => money.m2(n);
export const cur = () => money.symbol;
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const today = () => new Date().toISOString().slice(0, 10);

export const monthKey = (date: string) => date.slice(0, 7); // YYYY-MM

export const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'short', year: '2-digit' });
};

export const timeAgo = (iso: string, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export function toCSV(rows: Record<string, string | number | undefined>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

export function download(filename: string, content: string, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
