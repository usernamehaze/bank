import type { IntlTax } from './jurisdictions';

export type PayMethod = 'cash' | 'ewallet' | 'bank';

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'sale' | 'expense';
  amount: number;
  category: string;
  method: PayMethod;
  note?: string;
  vat?: number; // input VAT shown on a supplier receipt (from receipt scan)
  ref?: string; // receipt / invoice number, or link to an invoice / POS sale
}

export interface BusinessProfile {
  businessName: string;
  owner: string;
  businessType: string;
  location: string;
  monthsOperating: number;
  existingMonthlyDebt: number; // total monthly loan payments already owed
  billsOnTimeRate: number; // 0..1, share of utility/supplier bills paid on time
  equipmentValue: number; // freezer, shelves, etc. (for the balance sheet)
  cashOnHand: number; // cash drawer (bank balance is tracked separately)
  industry?: string;
  legalType?: string; // sole proprietor, partnership, corporation, …
  role?: string;
  employees?: string;
}

export interface PaymentSettings {
  gcash?: string;
  maya?: string;
  bank?: string; // e.g. "Landbank 1234-5678-90 (Rosa Dela Cruz)"
  qrImage?: string; // data URL of the store's static QR Ph code
}

export interface TaxSettings {
  startedOn?: string; // YYYY-MM-DD the business started keeping books here; no returns are due for periods before it
  country?: string; // jurisdiction code, default 'PH'
  currency?: string; // display currency; defaults to the country's
  intl?: IntlTax; // settings for countries other than the Philippines
  tin?: string; // tax ID (TIN, UEN, ABN, UTR, …)
  rdo?: string;
  vatRegistered: boolean;
  incomeTaxOption: 'eight' | 'osd' | 'itemized';
}

export interface Certificate2307 {
  id: string;
  date: string;
  payor: string;
  income: number; // income payment covered
  taxWithheld: number;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  address?: string;
}

export interface LineItem {
  description: string;
  qty: number;
  price: number;
  productId?: string;
}

export interface InvoicePayment {
  id: string;
  date: string;
  amount: number;
  method: PayMethod;
}

export interface Invoice {
  id: string;
  number: string;
  kind: 'invoice' | 'utang';
  customerId: string;
  date: string;
  dueDate: string;
  items: LineItem[];
  payments: InvoicePayment[];
  notes?: string;
  voided?: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  unit: string;
  cost: number;
  price: number;
  stock: number;
  reorderLevel: number;
  sku?: string;
}

export interface PosSale {
  id: string;
  time: string; // ISO
  items: { productId: string; name: string; qty: number; price: number; cost: number }[];
  method: PayMethod | 'utang';
  customerId?: string;
  invoiceId?: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  terms?: number; // payment terms in days
}

export interface Bill {
  id: string;
  number: string; // supplier's invoice number
  supplierId: string;
  date: string;
  dueDate: string;
  category: string;
  items: LineItem[];
  payments: InvoicePayment[];
  notes?: string;
}

export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringTxn {
  id: string;
  name: string;
  type: 'sale' | 'expense';
  amount: number;
  category: string;
  method: PayMethod;
  frequency: RecurringFrequency;
  nextDate: string;
  active: boolean;
}

export interface BankRule {
  id: string;
  contains: string; // description contains (case-insensitive)
  direction: 'in' | 'out' | 'any';
  category: string;
}

export interface BankTxn {
  id: string;
  date: string;
  description: string;
  amount: number; // + money in, − money out
  account: 'bank' | 'ewallet';
  status: 'review' | 'added' | 'excluded';
  category?: string;
  entryId?: string;
}

export interface UiPrefs {
  bookmarks: string[];
  hiddenWidgets: string[];
  privacy: boolean;
  sidebarCollapsed: boolean;
  locked?: boolean; // signed out: the PIN screen shows until the PIN is entered
  tour?: { basics?: 'done' | 'skipped'; seen?: string[]; off?: boolean }; // tutorials and Centi's tips
  /** Last time the cash drawer was counted. Cash on hand = this amount + cash in − cash out since. */
  cashCount?: { date: string; amount: number; baseline: number; estimated?: boolean };
  /** A count that didn't match, waiting to be sorted out. */
  cashMismatch?: { date: string; diff: number };
  /** Book-check warnings the owner said are fine. */
  okChecks?: string[];
}

export interface FundingSource {
  id: string;
  kind: 'bank' | 'card' | 'ewallet';
  provider: string; // e.g. bank or e-wallet name, typed by the user
  last4: string; // only the last 4 digits are ever stored
  primary?: boolean;
}

export interface Account {
  name: string;
  contact: string; // mobile number or email
  pinHash?: string; // salted SHA-256 of the PIN; the PIN itself is never stored
  pinSalt?: string;
  kyc: { status: 'none' | 'verified'; idType?: string; idLast4?: string; verifiedAt?: string };
  /** The mobile number or email was confirmed with a one-time code (Data Privacy Act): which one, how, and when. */
  contactCheck?: { contact: string; channel: 'sms' | 'email'; at: string };
  funding: FundingSource[];
  referralCode: string;
  notify: { bills: boolean; tax: boolean; scams: boolean; stock: boolean; budgets: boolean };
}

export interface Budget {
  id: string;
  category: string;
  limit: number; // per month
}

export interface FilingRecord {
  key: string; // matches ScheduledReturn.key
  form: string;
  period: string;
  payable: number; // amount on the return when it was filed
  lines: { label: string; amount: number }[]; // snapshot of the figures that were filed
  filedAt?: string;
  filingRef?: string; // eBIRForms / eFPS confirmation or reference number
  proof?: string; // thumbnail of the confirmation email / screenshot
  paidAt?: string;
  paymentChannel?: string;
  paymentRef?: string;
  amountPaid?: number;
}

export type ShareScope = 'score' | 'statements' | 'sales' | 'tax' | 'receivables' | 'inventory' | 'transactions';

export interface Consent {
  id: string;
  lender: string;
  purpose: string;
  scopes: ShareScope[];
  createdAt: string; // ISO
  expiresAt: string; // ISO
  revokedAt?: string;
  fingerprint: string;
  link: string;
}

export type LoanStatus = 'submitted' | 'review' | 'approved' | 'rejected' | 'disbursed';

export interface LoanApp {
  id: string;
  createdAt: string;
  applicant: string;
  business: string;
  amount: number;
  termMonths: number;
  annualRate: number; // e.g. 0.18 for 18%
  purpose: string;
  docs: string[];
  status: LoanStatus;
  creditScore?: number;
  officerNotes?: string;
  disbursedAt?: string;
  paymentsMade: number;
}

export interface Remittance {
  id: string;
  date: string;
  sender: string;
  amount: number;
  channel: string;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
}

export interface FundContribution {
  id: string;
  date: string;
  amount: number;
  note?: string;
}

export interface Claim {
  id: string;
  date: string;
  event: string;
  description: string;
  amount: number;
  status: 'filed' | 'processing' | 'paid';
}

export type Severity = 'info' | 'warning' | 'critical';
export type AlertSource = 'message' | 'link' | 'transaction' | 'login' | 'system';

export interface SecurityAlert {
  id: string;
  time: string; // ISO
  severity: Severity;
  source: AlertSource;
  title: string;
  detail: string;
  read: boolean;
}

export interface Transfer {
  id: string;
  time: string; // ISO
  amount: number;
  recipient: string;
  channel: string;
}

export interface GeoPoint {
  city: string;
  lat: number;
  lon: number;
}

export interface LoginEvent {
  id: string;
  time: string; // ISO
  success: boolean;
  device: string;
  location: GeoPoint;
}

export interface AppState {
  profile: BusinessProfile;
  entries: Entry[];
  loans: LoanApp[];
  remittances: Remittance[];
  goals: Goal[];
  fund: { monthsTarget: number; contributions: FundContribution[]; checklist: Record<string, boolean> };
  claims: Claim[];
  alerts: SecurityAlert[];
  transfers: Transfer[];
  logins: LoginEvent[];
  knownDevices: string[];
  accountBalance: number;
  customers: Customer[];
  invoices: Invoice[];
  products: Product[];
  posSales: PosSale[];
  payment: PaymentSettings;
  tax: TaxSettings;
  certificates: Certificate2307[];
  filings: FilingRecord[];
  consents: Consent[];
  suppliers: Supplier[];
  bills: Bill[];
  recurring: RecurringTxn[];
  bankRules: BankRule[];
  bankFeed: BankTxn[];
  ui: UiPrefs;
  account: Account;
  budgets: Budget[];
}
