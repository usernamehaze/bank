/**
 * Scam / phishing message detector for SMS, chat and email text.
 * Understands common English, Tagalog and Hiligaynon scam phrasing.
 */
import { checkUrl, extractUrls, levelFor, type RiskLevel, type UrlResult } from './urlChecker';

export type ScamCategory =
  | 'Credential phishing'
  | 'Account threat'
  | 'Prize / raffle scam'
  | 'Fake job / task scam'
  | 'Investment scam'
  | 'Family emergency scam'
  | 'Parcel / delivery scam'
  | 'Loan scam'
  | 'Wrong-transfer scam'
  | 'Suspicious link'
  | 'None';

interface Rule {
  category: ScamCategory;
  label: string;
  points: number;
  patterns: RegExp[];
}

const RULES: Rule[] = [
  {
    category: 'Credential phishing',
    label: 'Asks for your OTP, PIN, password or card details',
    points: 40,
    patterns: [
      /\b(otp|one[- ]time (pin|password|code)|m?pin|password|passcode|cvv|cvc|verification code)\b/i,
      /\b(ibigay|i-?send|ipadala|i-?reply|share|send|reply|enter|type)\b.{0,30}\b(code|otp|pin)\b/i,
    ],
  },
  {
    category: 'Account threat',
    label: 'Threatens to lock, suspend or close your account',
    points: 25,
    patterns: [
      /\b(suspend(ed)?|deactivat(ed|e|ion)|lock(ed)?|block(ed)?|frozen|freeze|restricted|terminated|disabled)\b/i,
      /\b(ma-?(su)?suspend|na-?lock|ma-?lock|ma-?block|isasara|ide-?deactivate|mabablock)\b/i,
    ],
  },
  {
    category: 'Credential phishing',
    label: 'Creates urgency or a deadline',
    points: 15,
    patterns: [
      /\b(urgent|immediately|right away|asap|act now|(with)?in \d+ ?(hours?|hrs?|mins?|minutes?)|today only|final (notice|warning)|last chance)\b/i,
      /\b(agad|ngayon din|ngayon na|madalian|dali|dalian|karon dayon|subong dayon|bago mag)\b/i,
    ],
  },
  {
    category: 'Prize / raffle scam',
    label: 'Says you won a prize, raffle or reward',
    points: 30,
    patterns: [
      /\b(congratulations?|congrats|you('ve| have)? won|winner|lucky (winner|draw)|raffle|jackpot|claim your (prize|reward))\b/i,
      /\b(nanalo|panalo|napili ka|nadaog|premyo|pa-?premyo)\b/i,
    ],
  },
  {
    category: 'Fake job / task scam',
    label: 'Offers easy money for simple online tasks',
    points: 30,
    patterns: [
      /\b(earn|kumita|sahod|income)\b.{0,40}(per day|a day|daily|kada araw|isang araw|\/day)/i,
      /\b(work from home|part[- ]time job|online job|simple tasks?|like and (follow|subscribe)|rate (products|hotels)|task commission)\b/i,
      /\b(hiring|naghahanap).{0,40}(no experience|walang experience)/i,
    ],
  },
  {
    category: 'Investment scam',
    label: 'Promises guaranteed or very high returns',
    points: 35,
    patterns: [
      /\b(guaranteed (returns?|profit|income)|double your (money|investment)|risk[- ]free|sure (profit|kita)|passive income)\b/i,
      /\b\d{1,3}\s?%\s?(per|a|kada|every)\s?(day|week|araw|linggo)\b/i,
      /\b(crypto|forex|bitcoin|usdt).{0,40}(invest|profit|kita|returns?)\b/i,
      /\b(doble|dodoble|madodoble).{0,30}(pera|investment|puhunan)/i,
    ],
  },
  {
    category: 'Family emergency scam',
    label: 'Claims a relative is in trouble and needs money now',
    points: 30,
    patterns: [
      /\b(na-?aksidente|naaksidente|naospital|nasa ospital|na-?hospital|nakulong|na-?ospital|naaresto)\b/i,
      /\b(ma|pa|mama|papa|nay|tay|tita|tito)\b.{0,60}\b(padala|pa-?load|send|pautang|kailangan ko)\b/i,
    ],
  },
  {
    category: 'Family emergency scam',
    label: 'Says it is a relative using a new number',
    points: 25,
    patterns: [
      /\b(this is (your|ur) (son|daughter|mom|dad|sister|brother)|(bago|new) (kong|ko na|ko nga) (number|numero)|new number ko|bag-o ko nga number|change number na ko)\b/i,
    ],
  },
  {
    category: 'Parcel / delivery scam',
    label: 'Fake delivery, customs or parcel fee',
    points: 25,
    patterns: [
      /\b(parcel|package|shipment|delivery)\b.{0,50}\b(fee|customs|on hold|failed|unpaid|re-?schedule|address)\b/i,
      /\b(customs (fee|duty|tax)|bayaran ang (delivery|customs))\b/i,
    ],
  },
  {
    category: 'Loan scam',
    label: 'Instant loan offer that needs an upfront fee',
    points: 30,
    patterns: [
      /\b(pre-?approved|approved agad|instant (cash|loan)|no collateral|walang collateral)\b.{0,60}\b(loan|utang|pautang|cash)\b/i,
      /\b(processing|insurance|release|activation|membership) fee\b/i,
    ],
  },
  {
    category: 'Wrong-transfer scam',
    label: 'Says money was sent by mistake and asks you to return it',
    points: 30,
    patterns: [
      /\b(wrong(ly)? (sent|transfer)|sent (it )?by mistake|na-?wrong send|nawrong send|nagkamali.{0,20}(send|padala))\b/i,
      /\b(pakibalik|please return|i-?refund|ibalik)\b/i,
    ],
  },
  {
    category: 'Credential phishing',
    label: 'Asks you to click a link to verify or update details',
    points: 20,
    patterns: [
      /\b(click|tap|visit|open|pindutin|i-?click)\b.{0,40}\b(link|here|below|dito)\b/i,
      /\b(verify|update|confirm|validate|re-?activate|i-?verify|i-?update)\b.{0,40}\b(account|details|info|identity|kyc|wallet)\b/i,
    ],
  },
  {
    category: 'Credential phishing',
    label: 'Asks you to send money, load or a fee',
    points: 15,
    patterns: [
      /\b(send|transfer|padala|ipadala|pa-?load|magpadala)\b.{0,40}(₱|php|p\d|\d+\s?k\b|pesos?|gcash|maya|load|fee)/i,
    ],
  },
];

export interface MessageFinding {
  label: string;
  category: ScamCategory;
  points: number;
}

export interface MessageResult {
  score: number;
  level: RiskLevel;
  category: ScamCategory;
  findings: MessageFinding[];
  links: UrlResult[];
  advice: string[];
}

export function analyzeMessage(text: string, sender = ''): MessageResult {
  const findings: MessageFinding[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(text)) && !seen.has(rule.label)) {
      seen.add(rule.label);
      findings.push({ label: rule.label, category: rule.category, points: rule.points });
    }
  }

  // Sender checks: regular mobile numbers claiming to be a bank / agency.
  const s = sender.trim();
  if (s && /^(\+?63|0)9\d{9}$/.test(s.replace(/[\s-]/g, '')) && /\b(bank|gcash|maya|bdo|bpi|landbank|sss|philhealth|bir|dti|lbc|j&t|customs)\b/i.test(text)) {
    findings.push({ label: 'Claims to be a company but came from a personal mobile number', category: 'Credential phishing', points: 20 });
  }

  const links = extractUrls(text).map(checkUrl);
  const worstLink = links.reduce((m, l) => Math.max(m, l.score), 0);
  if (links.length && worstLink >= 25) {
    findings.push({ label: `Contains a risky link (${links.find((l) => l.score === worstLink)?.host})`, category: 'Suspicious link', points: Math.round(worstLink * 0.6) });
  } else if (links.length && findings.length) {
    findings.push({ label: 'Contains a link together with other warning signs', category: 'Suspicious link', points: 10 });
  }

  const score = Math.min(100, findings.reduce((a, f) => a + f.points, 0));
  const level = levelFor(score);

  // Category: whichever category contributed the most points.
  const byCat = new Map<ScamCategory, number>();
  findings.forEach((f) => byCat.set(f.category, (byCat.get(f.category) ?? 0) + f.points));
  // A link is how a scam is delivered, not what kind of scam it is: prefer any other category.
  const ranked = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked.find(([c]) => c !== 'Suspicious link') ?? ranked[0];
  const category = level === 'safe' ? 'None' : top?.[0] ?? 'None';

  return { score, level, category, findings, links, advice: adviceFor(category, level) };
}

export function adviceFor(category: ScamCategory, level: RiskLevel): string[] {
  if (level === 'safe') return ['No strong scam signs found. Stay careful: banks and e-wallets never ask for your OTP or PIN.'];
  const common = [
    'Do NOT click links, reply, or call numbers in this message.',
    'Never share your OTP, PIN or password — not even with someone claiming to be bank staff.',
    'Report it: forward to your bank or e-wallet’s official channel, and call the CICC hotline 1326.',
  ];
  const specific: Partial<Record<ScamCategory, string>> = {
    'Prize / raffle scam': 'Real raffles never ask you to pay a fee or give your OTP to claim a prize.',
    'Fake job / task scam': 'Jobs that pay you for liking or rating, then ask you to “top up”, are task scams.',
    'Investment scam': 'Check if the company is registered with the SEC before investing. Guaranteed high returns are a red flag.',
    'Family emergency scam': 'Call your relative on their OLD, known number before sending anything.',
    'Parcel / delivery scam': 'Check delivery status only in the courier’s official app or website.',
    'Loan scam': 'Legit lenders deduct fees from the loan; they never ask you to pay before release.',
    'Wrong-transfer scam': 'If money really arrived by mistake, let your bank/e-wallet reverse it — do not send it back yourself.',
    'Account threat': 'Open your bank or e-wallet app directly (not through a link) to check your account.',
  };
  return specific[category] ? [specific[category]!, ...common] : common;
}
