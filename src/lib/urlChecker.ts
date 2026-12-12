/**
 * Phishing link checker. Pure heuristics: runs offline, explains every flag.
 * Brand names are used only to spot look-alike domains that impersonate them.
 */

export type RiskLevel = 'safe' | 'suspicious' | 'dangerous';

export interface UrlFinding {
  label: string;
  points: number;
}

export interface UrlResult {
  input: string;
  host: string;
  score: number; // 0..100
  level: RiskLevel;
  findings: UrlFinding[];
  official: boolean;
}

/** Official domains of commonly impersonated PH financial institutions and agencies. */
export const OFFICIAL_DOMAINS: Record<string, string[]> = {
  gcash: ['gcash.com'],
  maya: ['maya.ph', 'paymaya.com'],
  bdo: ['bdo.com.ph'],
  bpi: ['bpi.com.ph'],
  metrobank: ['metrobank.com.ph'],
  landbank: ['landbank.com'],
  pnb: ['pnb.com.ph'],
  unionbank: ['unionbankph.com'],
  securitybank: ['securitybank.com'],
  rcbc: ['rcbc.com'],
  chinabank: ['chinabank.ph'],
  eastwest: ['eastwestbanker.com'],
  bsp: ['bsp.gov.ph'],
  sss: ['sss.gov.ph'],
  philhealth: ['philhealth.gov.ph'],
  pagibig: ['pagibigfund.gov.ph'],
  bir: ['bir.gov.ph'],
  dti: ['dti.gov.ph'],
  lazada: ['lazada.com.ph'],
  shopee: ['shopee.ph'],
};

const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'rb.gy', 'ow.ly', 'shorturl.at',
  'tiny.cc', 's.id', 'rebrand.ly', 'bitly.ws', 't.ly', 'v.gd', 'shorturl.asia',
];

const RISKY_TLDS = [
  'xyz', 'top', 'click', 'icu', 'buzz', 'tk', 'ml', 'ga', 'cf', 'gq', 'cyou', 'rest', 'sbs',
  'cfd', 'monster', 'quest', 'lol', 'live', 'shop', 'online', 'site', 'vip', 'win', 'bond',
];

const LURE_WORDS = [
  'login', 'log-in', 'signin', 'verify', 'verification', 'secure', 'security', 'update', 'account',
  'confirm', 'unlock', 'suspend', 'reward', 'claim', 'prize', 'bonus', 'refund', 'kyc', 'otp', 'wallet',
];

// Common character swaps used in look-alike domains (g0v → gov, bd0 → bdo, rn → m).
const HOMOGLYPHS: [RegExp, string][] = [
  [/0/g, 'o'], [/1/g, 'l'], [/3/g, 'e'], [/4/g, 'a'], [/5/g, 's'], [/7/g, 't'], [/rn/g, 'm'], [/vv/g, 'w'],
];

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const normalizeGlyphs = (s: string) => HOMOGLYPHS.reduce((acc, [re, to]) => acc.replace(re, to), s);

const isSameOrSubdomain = (host: string, domain: string) => host === domain || host.endsWith('.' + domain);

export function levelFor(score: number): RiskLevel {
  return score >= 60 ? 'dangerous' : score >= 25 ? 'suspicious' : 'safe';
}

/** Pull URLs (with or without scheme) out of free text. */
export function extractUrls(text: string): string[] {
  const re = /\b((?:https?:\/\/|www\.)[^\s<>"']+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|ph|net|org|info|xyz|top|click|icu|buzz|tk|ml|ga|cf|gq|ly|gl|at|cc|io|me|co|live|shop|online|site|vip|win|bond|sbs|cfd|cyou|rest|quest|lol|monster|asia|id)(?:\/[^\s<>"']*)?)/gi;
  const found = text.match(re) ?? [];
  return [...new Set(found.map((u) => u.replace(/[.,;:!?)\]]+$/, '')))];
}

export function checkUrl(raw: string): UrlResult {
  const input = raw.trim();
  const findings: UrlFinding[] = [];
  const add = (label: string, points: number) => findings.push({ label, points });

  let url: URL | null = null;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `http://${input}`);
  } catch {
    url = null;
  }
  if (!url || !url.hostname.includes('.')) {
    return { input, host: '', score: 0, level: 'safe', findings: [{ label: 'Not a valid web address', points: 0 }], official: false };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const full = input.toLowerCase();
  const labels = host.split('.');
  const tld = labels[labels.length - 1];

  // Official domain? Return early as safe (but still warn on plain http).
  const officialBrand = Object.entries(OFFICIAL_DOMAINS).find(([, ds]) => ds.some((d) => isSameOrSubdomain(host, d)));
  const isGov = host.endsWith('.gov.ph');
  if (officialBrand || isGov) {
    if (url.protocol === 'http:' && /^https?:\/\//i.test(input)) add('Official domain but not using HTTPS (encrypted) connection', 10);
    const score = findings.reduce((a, f) => a + f.points, 0);
    return { input, host, score, level: levelFor(score), findings: findings.length ? findings : [{ label: `Matches an official domain${officialBrand ? ` for ${officialBrand[0].toUpperCase()}` : ' (.gov.ph)'}`, points: 0 }], official: true };
  }

  if (/^https?:\/\//i.test(input) && url.protocol === 'http:') add('No HTTPS: data you type is not encrypted', 10);
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add('Uses a raw IP address instead of a domain name', 35);
  if (labels.some((l) => l.startsWith('xn--'))) add('Uses look-alike international characters (punycode)', 35);
  if (SHORTENERS.some((s) => isSameOrSubdomain(host, s))) add('Shortened link hides the real destination', 25);
  if (RISKY_TLDS.includes(tld)) add(`".${tld}" domains are cheap and often used for scams`, 20);
  if (url.username || /@/.test(url.host + url.pathname.split('/')[0])) add('Contains "@" — the real site is after the @ sign', 30);
  if (labels.length > 4) add('Unusually many subdomains', 10);
  if ((host.match(/-/g) ?? []).length >= 2) add('Many hyphens in the domain name', 10);
  if (input.length > 100) add('Very long link', 5);

  const lures = LURE_WORDS.filter((w) => full.includes(w));
  if (lures.length) add(`Uses bait words: ${lures.slice(0, 4).join(', ')}`, Math.min(20, 8 * lures.length));

  // Brand impersonation: brand name (or a near-miss) appears in a domain that is not official.
  const hostTokens = normalizeGlyphs(labels.slice(0, -1).join('.')).split(/[.-]/).filter(Boolean);
  const normHost = normalizeGlyphs(host.replace(/[.-]/g, ''));
  for (const brand of Object.keys(OFFICIAL_DOMAINS)) {
    const exact = normHost.includes(brand) && brand.length >= 3;
    const near = hostTokens.some((t) => t.length >= 4 && brand.length >= 4 && t !== brand && levenshtein(t, brand) === 1);
    if (exact || near) {
      add(`Pretends to be ${brand.toUpperCase()} — official site is ${OFFICIAL_DOMAINS[brand][0]}`, 45);
      break;
    }
  }
  if (host !== normalizeGlyphs(host) && /\d/.test(labels[0])) add('Swaps letters for numbers (e.g. 0 for o)', 10);

  const score = Math.min(100, findings.reduce((a, f) => a + f.points, 0));
  if (findings.length === 0) findings.push({ label: 'No known red flags found. Still, never enter your PIN/OTP from a link.', points: 0 });
  return { input, host, score, level: levelFor(score), findings, official: false };
}
