/**
 * Centi for loan officers: answers questions about the loan book saved on this device (portfolio, applications,
 * collections, early warnings, member protection) and opens the right page or tutorial. Read-only: decisions,
 * payments and reminders stay with the officer, on their own pages.
 */
import type { BuddyLine, BuddyReply } from './buddy';
import { assess, daysBetweenISO, earlyWarnings, loanPosition, memberProtection, portfolio, type BankLoan, type BankState, type Borrower } from './bank';
import { php } from './format';
import { BANK_TOURS } from './bankTours';

export interface BankView { bank: BankState; loans: BankLoan[]; borrowers: Borrower[] }

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const nameOf = (v: BankView, id: string) => v.borrowers.find((b) => b.id === id)?.name ?? 'A member';

export const BANK_CHIPS = ['How is the portfolio?', 'Applications to review', 'Who is late?', 'Due this week', 'Early warnings', 'Teach me the basics'];

export function bankBriefing(v: BankView, today: string): BuddyReply {
  const p = portfolio(v, today);
  const first = (v.bank.officer || '').split(/\s+/)[0];
  const pending = v.loans.filter((l) => l.status === 'submitted' || l.status === 'review').length;
  const crit = earlyWarnings(v, today, php).filter((w) => w.severity === 'critical' && !v.bank.reviewedSignals.includes(w.id)).length;
  if (!v.loans.length) {
    return { mood: 'wave', text: `Hi${first ? ` ${first}` : ''}! I'm Centi. Your loan book is empty for now. When businesses apply through Centimo, their applications land in Applications and I'll help you review them.`, chips: ['Teach me the basics', 'What can you do?'] };
  }
  const lines: BuddyLine[] = [
    { label: 'Outstanding', value: php(p.outstanding) },
    { label: 'PAR 30', value: pct(p.par30), tone: p.par30 > 0.05 ? 'bad' : p.par30 > 0.02 ? 'warn' : 'good' },
    { label: 'Due in the next 7 days', value: `${p.dueNext7.count} · ${php(p.dueNext7.amount)}` },
  ];
  if (pending) lines.push({ label: 'Applications to review', value: String(pending), tone: 'warn' });
  if (crit) lines.push({ label: 'Critical warnings', value: String(crit), tone: 'bad' });
  return { mood: 'happy', text: `Good day${first ? `, ${first}` : ''}! Here's ${v.bank.institution} right now. Ask me about any borrower, or what needs you today.`, lines, chips: BANK_CHIPS.slice(0, 5) };
}

const PAGES: [RegExp, string, string][] = [
  [/\b(applications?|apply|queue|review)\b/, '#/bank/applications', 'Applications'],
  [/\b(borrowers?|members?)\b/, '#/bank/borrowers', 'Borrowers'],
  [/\b(collections?|collect|payments?|remind)\b/, '#/bank/collections', 'Collections'],
  [/\b(warnings?|signals?|risk)\b/, '#/bank/warnings', 'Early warnings'],
  [/\b(protection|scams?|advisory)\b/, '#/bank/protection', 'Member protection'],
  [/\b(reports?|shared)\b/, '#/bank/reports', 'Shared reports'],
  [/\b(settings?|pin|workspace)\b/, '#/bank/settings', 'Settings'],
  [/\b(desk|home|dashboard)\b/, '#/bank', 'Your dashboard'],
  [/\b(portfolio|bank dashboard)\b/, '#/bank/portfolio', 'Bank dashboard'],
];

const TOUR_WORDS: [RegExp, string][] = [
  [/\b(basic|basics|start|everything|around|workspace)\b/, 'basics'],
  [/\b(applications?|apply|approve|decide|review)\b/, 'applications'],
  [/\b(borrowers?|members?)\b/, 'borrowers'],
  [/\b(collections?|collect|payments?|remind)\b/, 'collections'],
  [/\b(warnings?|signals?|risk)\b/, 'warnings'],
  [/\b(protection|scams?|advisory)\b/, 'protection'],
  [/\b(reports?|shared)\b/, 'reports'],
  [/\b(portfolio|par|aging)\b/, 'portfolio'],
];

export function bankRespond(v: BankView, input: string, today: string): BuddyReply {
  const t = input.toLowerCase().replace(/[’']/g, "'").trim();
  if (!t || /^(hi|hello|hey|kumusta|musta|maayong|good (morning|afternoon|evening|day))\b/.test(t) && t.split(/\s+/).length <= 4) return bankBriefing(v, today);

  if (/\b(what can you do|help|tulong|bulig|commands?|who are you)\b/.test(t)) {
    return {
      mood: 'happy', text: 'I help you keep on top of the loan book. Try:',
      lines: [
        { label: 'Portfolio', value: '"how is the portfolio?", "PAR", "collected this month"' },
        { label: 'Applications', value: '"applications to review", "what do you recommend?"' },
        { label: 'Collections', value: '"who is late?", "due this week"' },
        { label: 'Borrowers', value: 'a name, like "tell me about Rosa"' },
        { label: 'Risk', value: '"early warnings", "scams on members"' },
        { label: 'Learn', value: '"tutorials", "teach me collections"' },
      ],
      chips: ['How is the portfolio?', 'Who is late?', 'Tutorials'],
    };
  }

  if (/\b(tutorials|guides|tips|lessons)\b/.test(t)) {
    return { mood: 'happy', text: 'Pick one. Each is a few short steps:', actions: Object.values(BANK_TOURS).map((x) => ({ kind: 'tour' as const, tour: x.id, label: x.name })) };
  }
  if (/\b(teach|tutorial|guide|paano|how do i|how to|show me how|turo)\b/.test(t)) {
    const id = TOUR_WORDS.find(([re]) => re.test(t))?.[1] ?? 'basics';
    const tour = BANK_TOURS[id];
    return { mood: 'happy', text: `Sure! I'll walk you through ${tour.topic}, one step at a time.`, actions: [{ kind: 'tour', tour: id, label: `Start: ${tour.name}` }] };
  }

  if (/^(open|go to|goto|show me|buksan|take me to)\b/.test(t)) {
    const hit = PAGES.find(([re]) => re.test(t));
    if (hit) return { mood: 'happy', text: `Opening ${hit[2]}.`, actions: [{ kind: 'go', href: hit[1], label: `Open ${hit[2]}` }] };
  }

  // A borrower by name
  const who = v.borrowers.find((b) => b.name.toLowerCase().split(/\s+/).some((w) => w.length > 2 && new RegExp(`\\b${w}\\b`).test(t)) || t.includes(b.business.toLowerCase()));
  if (who) {
    const loans = v.loans.filter((l) => l.borrowerId === who.id);
    const lines: BuddyLine[] = [
      { label: 'Business', value: who.business },
      { label: 'Centimo score', value: String(who.score), tone: who.score >= 680 ? 'good' : who.score >= 600 ? 'warn' : 'bad' },
      { label: 'Average monthly sales', value: php(who.avgMonthlySales) },
      { label: 'Sales trend', value: `${who.salesTrend >= 0 ? '+' : ''}${Math.round(who.salesTrend * 100)}%`, tone: who.salesTrend <= -0.2 ? 'bad' : undefined },
    ];
    for (const l of loans.slice(0, 3)) {
      const pos = loanPosition(l, today);
      lines.push({ label: `${l.id} · ${l.status}`, value: l.status === 'disbursed' ? (pos.daysLate ? `${pos.daysLate} days late` : pos.closed ? 'Paid off' : 'Current') : php(l.amount), tone: pos.daysLate > 30 ? 'bad' : pos.daysLate ? 'warn' : undefined });
    }
    return { mood: 'think', text: `${who.name}, ${who.industry} in ${who.location}:`, lines, actions: [{ kind: 'go', href: `#/bank/borrowers?b=${encodeURIComponent(who.id)}`, label: `Open ${who.name.split(' ')[0]}'s profile` }] };
  }

  if (/\b(applications?|apply|pending|queue|review|approve|recommend)\b/.test(t)) {
    const open = v.loans.filter((l) => l.status === 'submitted' || l.status === 'review');
    if (!open.length) return { mood: 'cheer', text: 'No applications waiting. Your queue is clear!' };
    return {
      mood: 'think', text: `${open.length} application${open.length > 1 ? 's' : ''} waiting. My suggestion for each (you decide):`,
      lines: open.slice(0, 6).map((l) => {
        const b = v.borrowers.find((x) => x.id === l.borrowerId);
        const a = b ? assess(l, b) : undefined;
        return { label: `${nameOf(v, l.borrowerId)} · ${php(l.amount)}`, value: a ? (a.recommendation === 'approve' ? 'Approve' : a.recommendation === 'decline' ? 'Decline' : 'Look closer') : 'Review', tone: a?.recommendation === 'approve' ? 'good' : a?.recommendation === 'decline' ? 'bad' : 'warn' };
      }),
      actions: [{ kind: 'go', href: '#/bank/applications', label: 'Open applications' }],
    };
  }

  if (/\b(late|overdue|arrears|delinquent|missed|par|atrasado|lapas)\b/.test(t)) {
    const late = v.loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, today) })).filter((x) => x.p.daysLate > 0).sort((a, b) => b.p.daysLate - a.p.daysLate);
    const p = portfolio(v, today);
    if (!late.length) return { mood: 'cheer', text: 'Nobody is late. Every active loan is current!' };
    return {
      mood: 'think', text: `${late.length} loan${late.length > 1 ? 's are' : ' is'} late, ${php(p.arrears)} past due. PAR 30 is ${pct(p.par30)}.`,
      lines: late.slice(0, 6).map(({ l, p: x }) => ({ label: `${nameOf(v, l.borrowerId)} · ${l.id}`, value: `${x.daysLate}d · ${php(x.arrears)}`, tone: x.daysLate > 30 ? 'bad' : 'warn' })),
      actions: [{ kind: 'go', href: '#/bank/collections', label: 'Send reminders in Collections' }],
    };
  }

  if (/\b(due|this week|upcoming|collect|collections?)\b/.test(t)) {
    const week = v.loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, today) })).filter((x) => x.p.nextDue && !x.p.daysLate && daysBetweenISO(today, x.p.nextDue) >= 0 && daysBetweenISO(today, x.p.nextDue) <= 7).sort((a, b) => a.p.nextDue!.localeCompare(b.p.nextDue!));
    if (!week.length) return { mood: 'happy', text: 'No payments due in the next 7 days.' };
    return {
      mood: 'happy', text: `${week.length} payment${week.length > 1 ? 's' : ''} due in the next 7 days:`,
      lines: week.slice(0, 8).map(({ l, p: x }) => ({ label: `${nameOf(v, l.borrowerId)} · ${x.nextDue}`, value: php(x.installment) })),
      actions: [{ kind: 'go', href: '#/bank/collections', label: 'Open collections' }],
    };
  }

  if (/\b(warnings?|signals?|risk|watch|danger)\b/.test(t)) {
    const w = earlyWarnings(v, today, php).filter((x) => !v.bank.reviewedSignals.includes(x.id));
    if (!w.length) return { mood: 'cheer', text: 'No early warnings to look at. All quiet.' };
    return {
      mood: 'wow', text: `${w.length} signal${w.length > 1 ? 's' : ''} to look at, most urgent first:`,
      lines: w.slice(0, 6).map((x) => ({ label: nameOf(v, x.borrowerId), value: x.title, tone: x.severity === 'critical' ? 'bad' : x.severity === 'warning' ? 'warn' : undefined })),
      actions: [{ kind: 'go', href: '#/bank/warnings', label: 'Open early warnings' }],
    };
  }

  if (/\b(scams?|protection|fraud|phishing|members? safe)\b/.test(t)) {
    const m = memberProtection(v.borrowers);
    return {
      mood: m.targeted ? 'wow' : 'cheer', text: `${m.targeted} of ${m.members} members were targeted by scams this month; Centimo flagged ${m.blocked} attempts they checked.`,
      lines: m.types.slice(0, 3).map((x) => ({ label: x.type, value: String(x.count) })),
      actions: [{ kind: 'go', href: '#/bank/protection', label: 'Send members an advisory' }],
    };
  }

  if (/\b(portfolio|summary|overview|how (is|are)|status|outstanding|collected|disbursed|lent)\b/.test(t)) {
    const p = portfolio(v, today);
    return {
      mood: p.par30 > 0.05 ? 'think' : 'happy',
      text: `${v.bank.institution}: ${php(p.outstanding)} outstanding across ${p.activeLoans} active loans. PAR 30 is ${pct(p.par30)}${p.par30 > 0.05 ? ', above the usual 5% line' : ''}.`,
      lines: [
        { label: 'Collected this month', value: php(p.collectedThisMonth), tone: 'good' },
        { label: 'Disbursed this month', value: php(p.disbursedThisMonth) },
        { label: 'Past due', value: php(p.arrears), tone: p.arrears ? 'warn' : undefined },
        { label: 'Active borrowers', value: String(p.activeBorrowers) },
      ],
      chips: ['Who is late?', 'Applications to review'],
    };
  }

  const page = PAGES.find(([re]) => re.test(t));
  if (page) return { mood: 'happy', text: `Want to open ${page[2]}?`, actions: [{ kind: 'go', href: page[1], label: `Open ${page[2]}` }] };

  return { mood: 'think', text: "I didn't catch that yet. Try one of these, or type a borrower's name:", chips: BANK_CHIPS };
}
