/** Tutorials for the bank workspace: the basics once, then each page's guide the first time it is opened. */
import type { Nudge, Tour } from './tours';
import { earlyWarnings, loanPosition, type BankLoan, type BankState, type Borrower } from './bank';
import { today } from './format';

const nav = (id: string) => `.tabbar a[href="#/bank/${id}"], .sidebar a[href="#/bank/${id}"]`;

export const BANK_TOURS: Record<string, Tour> = {
  basics: {
    id: 'basics', topic: 'the basics', name: 'The basics', blurb: 'Your workspace in 6 steps', steps: [
      { href: '#/bank', title: "Hi, I'm Centi!", body: "I help bank staff keep on top of their loans. Here's your workspace in six quick steps.", mood: 'wave' },
      { target: '.desk-kpis, .kpis, .content .card', title: 'Your dashboard', body: 'Loan officers get My desk: what to decide, records to double-check, who to collect from. Managers get the bank dashboard: the whole loan book, risk and the team.' },
      { target: nav('applications'), title: 'Applications', body: 'Businesses apply with their real Centimo records. Review, approve or decline, then disburse.' },
      { target: nav('collections'), title: 'Collections', body: "Who's due this week and who's late. Record payments and send reminders in Hiligaynon, Tagalog or English." },
      { target: nav('warnings'), title: 'Early warnings', body: 'Signals like a sales drop or missed tax filings, before a loan goes bad.' },
      { target: '.ask-centi, .buddy-fab', title: 'Ask me anything', body: 'Tap me and type "who is late?", "applications to review" or a borrower\'s name.', mood: 'happy' },
      { title: "That's the basics!", body: "I'll show you each page the first time you open it. Ask me \"tutorials\" any time to replay one.", mood: 'cheer' },
    ],
  },
  portfolio: {
    id: 'portfolio', topic: 'the portfolio page', name: 'Portfolio', blurb: 'Lent vs collected, risk and aging', steps: [
      { href: '#/bank/portfolio', target: 'card:Lent vs collected', title: 'Step 1: Lent vs collected', body: 'Each month: what you disbursed and what came back. Tap a month for the numbers.' },
      { target: 'card:Aging', title: 'Step 2: Aging', body: 'How much is current, and how much is 1–30, 31–60, 61–90 or over 90 days late.' },
      { target: 'card:To review', title: 'Step 3: What needs you', body: 'Applications waiting and the most urgent warnings, one tap away.' },
    ],
  },
  applications: {
    id: 'applications', topic: 'reviewing applications', name: 'Applications', route: 'applications', blurb: 'Review, decide, disburse', steps: [
      { href: '#/bank/applications', target: '.content .card', title: 'Step 1: Open an application', body: 'Each one shows the business, the amount and Centimo\'s suggestion. Tap to see the details.' },
      { title: 'Step 2: Check affordability', body: 'Inside, see the monthly payment against real monthly profit, missing documents and recent sales. The suggestion explains itself.', mood: 'think' },
      { title: 'Step 3: You decide', body: 'Approve, decline or ask for documents. Approved loans can be disbursed, and then appear in Collections.', mood: 'happy' },
    ],
  },
  borrowers: {
    id: 'borrowers', topic: 'borrower profiles', name: 'Borrowers', route: 'borrowers', blurb: 'Every member with a loan', steps: [
      { href: '#/bank/borrowers', target: '.content .card', title: 'Every borrower in one list', body: 'Search by name or business. Each profile shows the score, sales trend, tax filing and every loan.' },
      { title: 'Connected', body: 'Profiles update from the records businesses keep in Centimo, so you see changes without a site visit.', mood: 'cheer' },
    ],
  },
  collections: {
    id: 'collections', topic: 'collections', name: 'Collections', route: 'collections', blurb: 'Due, late, record payments', steps: [
      { href: '#/bank/collections', target: '.content .card.span-2', title: 'Step 1: Due and late', body: 'Payments due this week, and loans already late, oldest first.' },
      { title: 'Step 2: Record a payment', body: 'Tap a loan, then Record payment: cash, e-wallet or bank. The portfolio updates at once.', mood: 'happy' },
      { title: 'Step 3: Send a polite reminder', body: 'Remind writes a friendly message in the member\'s language. Copy it into SMS or chat.', mood: 'happy' },
    ],
  },
  warnings: {
    id: 'warnings', topic: 'early warnings', name: 'Early warnings', route: 'warnings', blurb: 'Act before a loan goes bad', steps: [
      { href: '#/bank/warnings', target: '.content .card.span-2:not(.warn-summary), .content .card', title: 'Step 1: Most urgent first', body: 'Missed payments, sales drops, stale records, unfiled taxes and scam attempts, ranked.' },
      { title: 'Step 2: Mark as reviewed', body: 'Once you have called the member or checked, mark the signal reviewed so the list stays short.', mood: 'think' },
    ],
  },
  protection: {
    id: 'protection', topic: 'member protection', name: 'Member protection', route: 'protection', blurb: 'Scams aimed at members', steps: [
      { href: '#/bank/protection', target: 'card:What scams members face, .content .card', title: 'Step 1: What members face', body: 'The scams members caught with Centimo this month, by type.' },
      { title: 'Step 2: Send an advisory', body: 'Write one warning and send it to every member, in their language. A scam loss hurts repayment too.', mood: 'wow' },
    ],
  },
  reports: {
    id: 'reports', topic: 'shared reports', name: 'Shared reports', route: 'reports', blurb: 'Open a report a business shared', steps: [
      { href: '#/bank/reports', target: '.content .card, .content section', title: 'Reports businesses share with you', body: 'When a business shares its Centimo report link or code, open it here to see verified sales, profit and filings.' },
    ],
  },
};

type BankNow = { bank: BankState; loans: BankLoan[]; borrowers: Borrower[] };
export const BANK_NUDGES: Nudge<BankNow>[] = [
  { id: 'apps', tour: 'applications', text: 'You have applications waiting. Want a quick guide to reviewing one?', when: (v) => v.loans.some((l) => l.status === 'submitted' || l.status === 'review') },
  { id: 'late', tour: 'collections', text: 'Some loans are late. I can show you how to record payments and send polite reminders.', when: (v) => v.loans.some((l) => l.status === 'disbursed' && loanPosition(l, today()).daysLate > 0) },
  { id: 'warn', tour: 'warnings', text: 'There are early warnings to look at. Want to see how they work?', when: (v) => earlyWarnings(v, today()).some((w) => w.severity === 'critical') },
  { id: 'protect', tour: 'protection', text: 'Members were targeted by scams this month. You can warn them all with one advisory.', when: (v) => v.borrowers.some((b) => b.scamIncidents > 0) },
];
