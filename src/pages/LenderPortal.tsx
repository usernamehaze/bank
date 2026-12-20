import { useState, type FormEvent } from 'react';
import { RecordCheckView } from '../bank/parts';
import { checkRecords } from '../lib/recordCheck';
import { Building2, ClipboardPaste, FilePlus2, Info, XCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import { decodeSnapshot, isExpired, tokenFromInput, type Snapshot } from '../lib/share';
import { today, cur, php } from '../lib/format';
import type { LoanApp } from '../lib/types';
import { Card, Empty, Field } from '../components/ui';
import { LenderReport } from '../components/LenderReport';
import { go } from '../lib/nav';

/** Bank / co-op side: open a report a business owner shared, then attach it to a loan application. */
export default function LenderPortal({ onAttach }: { onAttach?: (snap: Snapshot, fingerprint: string, amount: number, term: number) => void } = {}) {
  const { state, update, flash } = useStore();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<{ snap: Snapshot; fingerprint: string } | null>(null);
  const [amount, setAmount] = useState('50000');
  const [term, setTerm] = useState('12');

  const open = async (e?: FormEvent, value = input) => {
    e?.preventDefault();
    setError('');
    setReport(null);
    const r = await decodeSnapshot(tokenFromInput(value));
    if (!r) return setError('That link or code could not be read. Ask the owner to send it again.');
    if (isExpired(r.snap)) return setError(`This share expired on ${new Date(r.snap.expiresAt).toLocaleDateString('en-PH')}. The owner has to share again.`);
    setReport(r);
  };

  const useLatest = () => {
    const c = state.consents.find((x) => !x.revokedAt && x.expiresAt > new Date().toISOString());
    if (!c) return flash('No active share on this device', 'Create one under "Share with lender" first.', 'warning');
    setInput(c.link);
    open(undefined, c.link);
  };

  const attach = () => {
    if (!report) return;
    const { snap, fingerprint } = report;
    if (onAttach) { onAttach(snap, fingerprint, Number(amount) || 0, Number(term) || 12); return; }
    const loan: LoanApp = {
      id: `L-${1000 + state.loans.length + 1}`,
      createdAt: today(),
      applicant: snap.business.owner,
      business: snap.business.name,
      amount: Number(amount) || 0,
      termMonths: Number(term) || 12,
      annualRate: 0.24,
      purpose: snap.purpose || 'Business loan',
      docs: [`Centimo shared report (${fingerprint})`, ...snap.scopes.map((s) => `Shared: ${s}`)],
      status: 'review',
      creditScore: snap.score?.score,
      officerNotes: `Consent until ${snap.expiresAt.slice(0, 10)} for ${snap.lender}.`,
      paymentsMade: 0,
    };
    update((s) => ({ ...s, loans: [loan, ...s.loans] }));
    flash('Added to loan applications', `${loan.id} · ${snap.business.name} is now in review`, 'info');
    sessionStorage.setItem('centimo.loansView', 'officer');
    go('loans');
  };

  return (
    <div className="grid">
      <div className="note span-2"><Building2 size={16} style={{ verticalAlign: -3 }} /> <b>For banks, co-ops and MFIs.</b> Open a report a business owner shared with you. You see only what they chose to share, and only until it expires.</div>

      <Card title={<><ClipboardPaste size={18} style={{ verticalAlign: -3 }} /> Open a shared report</>}>
        <form className="form" onSubmit={open}>
          <Field label="Share link or code"><textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste the link the business owner sent you" /></Field>
          <div className="row">
            <button className="btn" disabled={!input.trim()}>Open report</button>
            <button type="button" className="btn ghost" onClick={useLatest}>Demo: use my latest share</button>
          </div>
          {error && <p className="bad-text"><XCircle size={15} style={{ verticalAlign: -3 }} /> {error}</p>}
        </form>
      </Card>

      <Card title={<><FilePlus2 size={18} style={{ verticalAlign: -3 }} /> Attach to a loan application</>}>
        {!report ? <Empty>Open a report first.</Empty> : (
          <div className="form">
            <p className="muted">Creates an application for <b>{report.snap.business.name}</b> in the officer queue, with the report fingerprint saved for your audit trail.</p>
            <div className="row">
              <Field label={`Amount (${cur()})`}><input type="number" min="1000" step="1000" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <Field label="Term (months)"><input type="number" min="1" max="60" value={term} onChange={(e) => setTerm(e.target.value)} /></Field>
            </div>
            {report.snap.score && <p><small>Suggested by the score: up to <b className="money">{php(report.snap.score.recommendedLoan)}</b></small></p>}
            <button className="btn" onClick={attach}>Add to applications</button>
          </div>
        )}
      </Card>

      {report && report.snap.records && report.snap.score && (
        <Card className="span-2" title="Can you trust these numbers?">
          <RecordCheckView rc={checkRecords(report.snap.records, report.snap.score.avgMonthlySales, php)} reported={report.snap.score.avgMonthlySales} />
        </Card>
      )}
      {report && (
        <Card className="span-2">
          <LenderReport snap={report.snap} fingerprint={report.fingerprint} />
        </Card>
      )}
      {!report && <p className="muted span-2"><small><Info size={13} style={{ verticalAlign: -2 }} /> Coming next for partner banks: a Centimo server that checks consent on every view, plus webhooks for new filings and early-warning signals during the loan term.</small></p>}
    </div>
  );
}
