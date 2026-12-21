import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addMonthsISO, installmentOf, seedBank, type BankLoan, type BankState, type Borrower } from './bank';
import { useStore } from './store';
import { today } from './format';
import { scoreBusiness } from './creditScore';
import { monthlySummaries } from './finance';
import type { AppState, LoanApp } from './types';
import { evidenceFromEntries } from './recordCheck';

const KEY = 'centimo.bank.v1';

function load(): BankState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw) as BankState; return { ...s, locked: s.locked || !!s.pinHash }; }
  } catch { /* fall back to the demo portfolio */ }
  return seedBank(today());
}

/** The business on this device, seen as a bank borrower: built from its own Centimo records. */
export function appBorrower(s: AppState): Borrower {
  const score = scoreBusiness(s.profile, s.entries);
  const months = monthlySummaries(s.entries).filter((m) => m.month < today().slice(0, 7));
  const last = months[months.length - 1];
  const prior = months.slice(-4, -1);
  const base = prior.length ? prior.reduce((a, m) => a + m.sales, 0) / prior.length : 0;
  const lastEntry = [...s.entries].sort((a, b) => b.date.localeCompare(a.date))[0]?.date;
  return {
    id: 'B-APP', name: s.account.name || s.profile.owner, business: s.profile.businessName || 'Your business', industry: s.profile.industry ?? 'Retail',
    location: s.profile.location, score: score.score, memberSince: s.entries.map((e) => e.date).sort()[0] ?? today(),
    avgMonthlySales: Math.round(score.avgMonthlySales), avgMonthlyNet: Math.round(score.avgMonthlyNet),
    salesTrend: last && base ? Math.round(((last.sales - base) / base) * 100) / 100 : 0,
    digitalShare: s.entries.filter((e) => e.type === 'sale').length ? s.entries.filter((e) => e.type === 'sale' && e.method !== 'cash').length / s.entries.filter((e) => e.type === 'sale').length : 0,
    filingRate: 1, lastRecordDays: lastEntry ? Math.max(0, Math.round((Date.parse(today()) - Date.parse(lastEntry)) / 86_400_000)) : 99,
    scamIncidents: s.alerts.filter((a) => a.severity !== 'info').length, sharing: s.consents.some((c) => !c.revokedAt && c.expiresAt > new Date().toISOString()),
    evidence: evidenceFromEntries(s.entries, s.bankFeed ?? [], today(), [...s.loans].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt.slice(0, 10)),
  };
}

const fromApp = (l: LoanApp): BankLoan => ({
  id: l.id, borrowerId: 'B-APP', amount: l.amount, termMonths: l.termMonths, annualRate: l.annualRate, purpose: l.purpose, status: l.status,
  source: 'centimo', appliedAt: l.createdAt.slice(0, 10), disbursedAt: l.disbursedAt?.slice(0, 10), docs: l.docs, missingDocs: [], notes: l.officerNotes,
  payments: l.disbursedAt ? Array.from({ length: l.paymentsMade ?? 0 }, (_, i) => ({ date: addMonthsISO(l.disbursedAt!.slice(0, 10), i + 1), amount: Math.round(installmentOf(l) * 100) / 100 })) : [],
});

interface Bank {
  bank: BankState;
  setBank: (fn: (s: BankState) => BankState) => void;
  /** Bank's own loans plus applications made in the business app on this device. */
  loans: BankLoan[];
  borrowers: Borrower[];
  borrower: (id: string) => Borrower | undefined;
  patchLoan: (id: string, patch: Partial<BankLoan>) => void;
  reset: () => void;
}

const Ctx = createContext<Bank | null>(null);

export function BankProvider({ children }: { children: ReactNode }) {
  const { state, update } = useStore();
  const [bank, setState] = useState<BankState>(load);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(bank)); } catch { /* storage full */ } }, [bank]);
  const setBank = useCallback((fn: (s: BankState) => BankState) => setState(fn), []);
  // Another tab (or the business app) changed the bank data.
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === KEY && e.newValue) try { setState(JSON.parse(e.newValue)); } catch { /* ignore */ } };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const mine = state.loans.filter((l) => l.business === state.profile.businessName);
  const me = useMemo(() => appBorrower(state), [state]);
  const loans = useMemo(() => [...mine.map(fromApp), ...bank.loans], [mine, bank.loans]);
  const borrowers = useMemo(() => (mine.length ? [me, ...bank.borrowers] : bank.borrowers), [mine.length, me, bank.borrowers]);

  const patchLoan = (id: string, patch: Partial<BankLoan>) => {
    if (state.loans.some((l) => l.id === id)) {
      update((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, status: patch.status ?? l.status, officerNotes: patch.notes ?? l.officerNotes, disbursedAt: patch.disbursedAt ?? l.disbursedAt, paymentsMade: patch.payments ? patch.payments.length : l.paymentsMade, creditScore: l.creditScore ?? me.score } : l)) }));
    } else setBank((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  };
  const reset = () => setState((b) => ({ ...seedBank(today()), institution: b.institution, officer: b.officer, role: b.role, pinHash: b.pinHash, pinSalt: b.pinSalt, contact: b.contact, instType: b.instType, branch: b.branch, staffIdLast4: b.staffIdLast4, verifiedAt: b.verifiedAt, contactCheck: b.contactCheck, products: b.products, reminderLang: b.reminderLang, setup: true }));

  return <Ctx.Provider value={{ bank, setBank, loans, borrowers, borrower: (id) => borrowers.find((b) => b.id === id), patchLoan, reset }}>{children}</Ctx.Provider>;
}

export function useBank() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useBank outside BankProvider');
  return c;
}
