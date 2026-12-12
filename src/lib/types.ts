export type PayMethod = 'cash' | 'ewallet' | 'bank';

export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'sale' | 'expense';
  amount: number;
  category: string;
  method: PayMethod;
  note?: string;
}

export interface BusinessProfile {
  businessName: string;
  owner: string;
  businessType: string;
  location: string;
  monthsOperating: number;
  existingMonthlyDebt: number; // total monthly loan payments already owed
  billsOnTimeRate: number; // 0..1, share of utility/supplier bills paid on time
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
}
