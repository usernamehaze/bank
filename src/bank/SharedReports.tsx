import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { REQUIRED_DOCS, type BankLoan, type Borrower } from '../lib/bank';
import { today } from '../lib/format';
import LenderPortal from '../pages/LenderPortal';
import { bankGo } from './BankApp';

/** Open a report a business shared from Centimo and turn it into an application in the queue. */
export default function SharedReports() {
  const { bank, setBank } = useBank();
  const { flash } = useStore();
  return (
    <LenderPortal onAttach={(snap, fingerprint, amount, term) => {
      const t = today();
      const existing = bank.borrowers.find((b) => b.business === snap.business.name && b.name === snap.business.owner);
      const id = existing?.id ?? `B-${300 + bank.borrowers.length}`;
      const borrower: Borrower = existing ?? {
        id, name: snap.business.owner, business: snap.business.name, industry: snap.business.type, location: snap.business.location,
        score: snap.score?.score ?? 600, memberSince: t, avgMonthlySales: Math.round(snap.score?.avgMonthlySales ?? 0), avgMonthlyNet: Math.round(snap.score?.avgMonthlyNet ?? 0),
        salesTrend: 0, digitalShare: 0, filingRate: snap.business.tinOnFile ? 1 : 0.5, lastRecordDays: snap.business.lastRecord ? Math.max(0, Math.round((Date.parse(t) - Date.parse(snap.business.lastRecord)) / 86_400_000)) : 30,
        scamIncidents: 0, sharing: true, evidence: snap.records,
      };
      const loanId = `PL-${2100 + bank.loans.length}`;
      const docs = [`Centimo shared report (${fingerprint})`, 'Bookkeeping records'];
      const loan: BankLoan = {
        id: loanId, borrowerId: id, amount, termMonths: term, annualRate: 0.24, purpose: snap.purpose || 'Business loan', status: 'review', source: 'centimo',
        appliedAt: t, docs, missingDocs: REQUIRED_DOCS.filter((d) => !docs.includes(d)), payments: [], notes: `Consent until ${snap.expiresAt.slice(0, 10)}.`,
      };
      setBank((s) => ({ ...s, borrowers: existing ? s.borrowers : [borrower, ...s.borrowers], loans: [loan, ...s.loans] }));
      flash('Added to applications', `${loanId} · ${snap.business.name}`, 'info');
      bankGo('applications', `?l=${loanId}`);
    }} />
  );
}
