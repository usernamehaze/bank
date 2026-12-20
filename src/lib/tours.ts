/**
 * Tutorials. "basics" runs once, right after the first sign-in. Every other tour is offered the first time
 * the owner opens that feature, or later by Centi when it becomes useful ("nudges"), never all at once.
 */
import type { AppState } from './types';
import type { Mood } from '../components/Mascot';

export type TourId = 'basics' | 'store' | 'bookscheck' | 'books' | 'pos' | 'invoices' | 'inventory' | 'bills' | 'tax' | 'credit' | 'budgets' | 'security' | 'reports';

export interface TourStep {
  /** CSS selectors (first visible wins), or "card:<title words>" for the card with that heading. None = centred. */
  target?: string;
  title: string;
  body: string;
  mood?: Mood;
  /** Open this page before showing the step. */
  href?: string;
}

export interface Tour { id: string; name: string; topic: string; route?: string; blurb: string; steps: TourStep[] }

export const TOURS: Record<TourId, Tour> = {
  basics: {
    id: 'basics', topic: 'the basics', name: 'The basics', blurb: 'Home, recording, scam protection and me', steps: [
      { title: "Hi, I'm Centi!", body: "I'm your loyal money dog. I help you watch every centimo. Let me show you the basics. It takes 30 seconds.", mood: 'wave', href: '#/dashboard' },
      { target: '.tab-new, .new-btn', title: 'Record anything here', body: 'Tap + to add a sale, an expense or an invoice, or to scan a receipt. Everything you record shows up on Home.' },
      { target: 'card:Profit, card:Sales, .content .card', title: 'Your business at a glance', body: 'Sales, spending and profit update by themselves as you record. Tap a card to see more.' },
      { target: '.tabbar a[href="#/security"], .sidebar a[href="#/security"]', title: 'Bantay watches for scams', body: 'Paste a suspicious text or link here to check it. Centimo never asks for your PIN or OTP.' },
      { target: '.tasks-btn', title: 'Your to-do list', body: 'Setup steps and reminders, like bills due or taxes to file, wait for you here.' },
      { target: '.ask-centi, .buddy-fab', title: 'Ask me anything', body: 'Tap me and type like you talk: "sold 500 gcash" or "magkano ang gastos ko this week?" I\'ll do the bookkeeping.', mood: 'happy' },
      { title: "That's the basics!", body: "As you use Centimo, I'll pop in now and then to show you the next feature, one at a time. No rush.", mood: 'cheer' },
    ],
  },
  store: {
    id: 'store', topic: 'your store', name: 'My store', route: 'store', blurb: 'Sell, products, utang and bills in one place', steps: [
      { href: '#/store?tab=sell', target: '.store-tabs', title: 'Your whole store, one page', body: 'Four tabs: Sell, My products, Utang and What I owe. The little number on a tab tells you something needs you.', mood: 'wave' },
      { target: '.store-tabs [role=tab]:nth-child(1)', title: 'Sell', body: 'Tap what the customer buys, then cash, GCash or utang. Stock and your books update by themselves.' },
      { href: '#/store?tab=products', target: '.store-tabs [role=tab]:nth-child(2)', title: 'My products', body: 'Your prices and how many are left. Items running low show here so you can restock in time.' },
      { href: '#/store?tab=utang', target: '.store-tabs [role=tab]:nth-child(3)', title: 'Utang: who owes you', body: 'Everyone who will pay later, how much, and how many days late. Tap Remind to send a polite message.' },
      { href: '#/store?tab=bills', target: '.store-tabs [role=tab]:nth-child(4)', title: 'What I owe', body: 'Bills from your suppliers and when they are due. Paying on time helps your credit score.' },
      { title: 'That’s your store!', body: 'Find it any time: My store in the menu, or Store at the bottom of your phone.', mood: 'cheer' },
    ],
  },
  bookscheck: {
    id: 'bookscheck', topic: 'checking your books', name: 'Books check', route: 'accounts', blurb: 'Find what’s missing and fix it', steps: [
      { href: '#/accounts', target: '#books-check', title: 'I check your books for you', body: 'If something is missing or doesn’t add up, I list it here. You don’t need to know accounting.', mood: 'wave' },
      { target: '.bc-equation', title: 'The one rule of the books', body: 'What you own, minus what you owe, is what is really yours. If a number here looks wrong, a sale or expense is probably missing.' },
      { target: '.bc-list li, #books-check', title: 'What to fix, and how', body: '“Fix this” means a number is wrong. “Please check” means it might be. Each one tells you what to do, with a button to do it.' },
      { target: '.bc-head button', title: 'Count your cash now and then', body: 'Count the money in your drawer and type it. If it’s short or extra, I help you find the missing sale or expense.' },
      { target: '.coa-filter, card:Chart of accounts', title: 'The boxes your money goes in', body: 'Every sale and expense is sorted into these boxes for you, like “What you own” and “Running costs”. You never have to type here.' },
      { title: 'Done!', body: 'When everything adds up, the Books check turns calm and says your books look complete.', mood: 'cheer' },
    ],
  },
  books: {
    id: 'books', topic: 'bookkeeping and receipt scanning', name: 'Bookkeeping & receipts', route: 'books', blurb: 'Record sales and expenses, scan receipts', steps: [
      { href: '#/books', target: 'card:Quick add', title: 'Step 1: Type it like you talk', body: 'Write "sale 1500 gcash" or "gastos 800 transport" and press Add. Centimo picks the category for you.' },
      { target: '.scan-btns, card:Scan a receipt', title: 'Step 2: Or snap the receipt', body: 'Take photo opens your camera. Centimo reads the store, total and VAT. Check them, then tap Save expense.' },
      { target: '.where-goes', title: 'Step 3: See where it goes', body: 'Type an amount and I show exactly which part of your books changes, like “+₱350 to Cash on hand”.' },
      { target: 'card:Entries', title: 'Step 4: Everything in one list', body: 'All your records for the month. The “Goes to” column shows where each one went. Fix or delete any entry here.' },
      { target: '#books-check', title: 'Step 5: I check for mistakes', body: 'If something is missing or doesn’t add up, the Books check at the top tells you what to do next.' },
      { title: 'Connected', body: 'Every record feeds your Reports, your Tax estimate and your Credit score, so you only type it once.', mood: 'cheer' },
    ],
  },
  pos: {
    id: 'pos', topic: 'selling with the POS', name: 'Selling with POS', route: 'pos', blurb: 'Ring up sales and track stock', steps: [
      { href: '#/store?tab=sell', target: '.content .card', title: 'Step 1: Tap what the customer buys', body: 'Tap products to add them to the cart. Tap again to add more.' },
      { target: '.content .card:last-of-type, .content section:last-of-type', title: 'Step 2: Take the payment', body: 'Choose cash, e-wallet or utang, then finish the sale. Centimo works out the change.' },
      { title: 'Connected', body: 'Each sale lowers your stock in Inventory and is recorded in your Books automatically.', mood: 'cheer' },
    ],
  },
  invoices: {
    id: 'invoices', topic: 'invoices and utang', name: 'Invoices & utang', route: 'invoices', blurb: 'Bill customers and collect', steps: [
      { href: '#/store?tab=utang', target: 'card:Invoices', title: 'Step 1: Create an invoice or utang', body: 'Use New invoice for formal billing, or Utang for a customer who will pay later.' },
      { target: 'card:Customers who owe', title: 'Step 2: See who owes you', body: 'Everyone with a balance, and how many days late they are.' },
      { title: 'Step 3: Send a friendly reminder', body: 'Open an invoice and tap Remind. Centimo writes the message in English, Tagalog or Hiligaynon with a pay link.', mood: 'happy' },
      { title: 'Connected', body: 'Payments you receive go straight into your Books and count toward your credit score.', mood: 'cheer' },
    ],
  },
  inventory: {
    id: 'inventory', topic: 'tracking your stock', name: 'Inventory', route: 'inventory', blurb: 'Products, stock and reorder alerts', steps: [
      { href: '#/store?tab=products', target: 'card:product', title: 'Step 1: Add a product', body: 'Name, cost, selling price and how many you have. Set a reorder level so I can warn you.' },
      { target: 'card:Stock list', title: 'Step 2: Watch your stock', body: 'Items running low turn amber. Tap one to restock or edit it.' },
      { title: 'Connected', body: 'Products appear in Sell (POS), and every sale lowers the stock count.', mood: 'cheer' },
    ],
  },
  bills: {
    id: 'bills', topic: 'paying supplier bills', name: 'Bills & suppliers', route: 'bills', blurb: 'Pay suppliers on time', steps: [
      { href: '#/store?tab=bills', target: 'card:New bill', title: 'Step 1: Add a supplier bill', body: 'Enter what you owe and when it is due.' },
      { target: 'card:Bills to pay, card:All bills', title: 'Step 2: Pay before the due date', body: 'Slide to pay when you are ready. I remind you a few days before.' },
      { title: 'Connected', body: 'Paid bills become expenses in your Books, and paying on time raises your credit score.', mood: 'cheer' },
    ],
  },
  tax: {
    id: 'tax', topic: 'your taxes', name: 'Taxes', route: 'tax', blurb: 'Estimates, forms and deadlines', steps: [
      { href: '#/tax', target: '.content .card', title: 'Step 1: Check your estimate', body: 'Centimo estimates your tax from what you recorded. It is a guide, not a filed return.' },
      { target: 'card:tax setup', title: 'Step 2: Set up once', body: 'Add your TIN and whether you are VAT or non-VAT so the forms are right.' },
      { title: 'Step 3: File on time', body: 'Tax filing lists each return and its deadline, and fills the numbers from your books.', mood: 'happy' },
    ],
  },
  credit: {
    id: 'credit', topic: 'your credit score', name: 'Credit score & loans', route: 'credit', blurb: 'Build a score, get loan-ready', steps: [
      { href: '#/credit', target: 'card:credit score', title: 'Step 1: Your score', body: 'Built from your real daily records. The more months you record, the stronger it gets.' },
      { target: 'card:raise your score', title: 'Step 2: Raise it', body: 'Clear tips, like recording every day and paying bills on time.' },
      { target: 'card:Loan readiness', title: 'Step 3: Get loan-ready', body: 'See how much you can safely borrow, then apply in Loans and share your report with a lender.' },
    ],
  },
  budgets: {
    id: 'budgets', topic: 'budgets', name: 'Budgets', route: 'budgets', blurb: 'Spending limits that warn you', steps: [
      { href: '#/budgets', target: '.content .card', title: 'Step 1: Set a monthly limit', body: 'Pick a category, like Electricity or Transport, and how much you want to spend.' },
      { target: 'card:This month vs last', title: 'Step 2: Compare months', body: 'See where spending went up, so you can act early.' },
      { title: 'Connected', body: 'Every expense you record counts toward its budget, and I warn you at 80%.', mood: 'cheer' },
    ],
  },
  security: {
    id: 'security', topic: 'scam protection', name: 'Scam protection', route: 'security', blurb: 'Check texts and links', steps: [
      { href: '#/security', target: 'card:Paste a text', title: 'Step 1: Paste a suspicious message', body: 'A text saying your e-wallet is suspended? Paste it here and Centimo tells you if it is a scam.' },
      { target: 'card:Check a link', title: 'Step 2: Check links first', body: 'Paste a link before you open it. Fake bank and e-wallet sites are flagged.' },
      { target: 'card:golden rules', title: 'Step 3: The golden rules', body: 'Never share your PIN or OTP. Not with friends, not with "Centimo", not with the bank.', mood: 'wow' },
    ],
  },
  reports: {
    id: 'reports', topic: 'your reports', name: 'Reports', route: 'reports', blurb: 'Profit & loss, balance sheet', steps: [
      { href: '#/reports', target: '.content .card, .content section', title: 'Your reports, ready', body: 'Profit & loss, balance sheet and cash flow, built from your records. Download or share them with a lender.' },
    ],
  },
};

export interface TourProgress { basics?: 'done' | 'skipped'; seen?: string[]; off?: boolean }
export const tourOf = (s: AppState): TourProgress => s.ui.tour ?? {};

/** Centi's gentle "did you know" nudges: the next connected feature, once the owner is ready for it. */
export interface Nudge<S = AppState> { id: string; tour: string; text: string; when: (s: S) => boolean }

export const NUDGES: Nudge[] = [
  { id: 'first-record', tour: 'books', text: 'You recorded your first entry! Want to see where it goes, and how to scan receipts?', when: (s) => s.entries.length >= 1 },
  { id: 'store', tour: 'store', text: 'Your products, utang and bills are all in My store now. Want a quick look?', when: (s) => s.entries.length >= 2 },
  { id: 'credit', tour: 'credit', text: 'Your records are starting to build a credit score. Want to see it?', when: (s) => s.entries.length >= 5 },
  { id: 'products', tour: 'inventory', text: 'Selling the same items often? Add them as products so I can track your stock.', when: (s) => s.entries.filter((e) => e.type === 'sale').length >= 4 && !s.products.length },
  { id: 'budgets', tour: 'budgets', text: 'You have a few expenses now. A budget warns you before spending gets too high.', when: (s) => s.entries.filter((e) => e.type === 'expense').length >= 3 && !s.budgets.length },
  { id: 'invoices', tour: 'invoices', text: 'Do customers ever pay later (utang)? I can track it and send polite reminders.', when: (s) => s.entries.length >= 6 },
  { id: 'security', tour: 'security', text: 'Got a strange text about your e-wallet? I can check if it is a scam.', when: (s) => s.entries.length >= 2 },
  { id: 'tax', tour: 'tax', text: 'Your sales are adding up. Want a quick look at your tax estimate and deadlines?', when: (s) => s.entries.filter((e) => e.type === 'sale').length >= 8 },
  { id: 'bookscheck', tour: 'bookscheck', text: 'Want me to show you how I check your books for missing numbers, and how to count your cash?', when: (s) => s.entries.length >= 10 || !!s.ui.cashMismatch },
  { id: 'reports', tour: 'reports', text: 'You have enough records for a real profit & loss report. Want to see it?', when: (s) => s.entries.length >= 12 },
];

/** The next nudge to show, if any. */
export function nextNudge(s: AppState): Nudge | undefined {
  return pickNudge(NUDGES, s, tourOf(s));
}

/** The first nudge whose moment has come, once the basics are done and tips are on. */
export function pickNudge<S>(list: Nudge<S>[], s: S, t: TourProgress): Nudge<S> | undefined {
  if (t.off || !t.basics) return undefined;
  const seen = new Set(t.seen ?? []);
  return list.find((n) => !seen.has(`nudge:${n.id}`) && !seen.has(`tour:${n.tour}`) && n.when(s));
}
