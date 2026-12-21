import { useMemo, useState, type FormEvent } from 'react';
import { requireVerified } from '../components/VerifyCode';
import { requirePin } from '../components/PinPrompt';
import { User, Landmark, AlertTriangle, CheckCircle2, CircleAlert, CalendarClock } from 'lucide-react';
import { useStore } from '../lib/store';
import { amortization, monthlyPayment } from '../lib/finance';
import { scoreBusiness } from '../lib/creditScore';
import { php, php2, today, cur } from '../lib/format';
import type { LoanApp, LoanStatus } from '../lib/types';
import { Badge, Card, Empty, Field, Stat } from '../components/ui';

const DOCS = ['Valid ID', 'Barangay business permit', 'DTI registration', 'Proof of address', 'Bookkeeping records (Centimo)', 'Photos of business'];
const STATUS_FLOW: LoanStatus[] = ['submitted', 'review', 'approved', 'disbursed'];
const STATUS_LABEL: Record<LoanStatus, string> = { submitted: 'Submitted', review: 'Under review', approved: 'Approved', rejected: 'Rejected', disbursed: 'Disbursed' };

function addMonths(date: string, n: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

export default function Loans() {
  const { state, update } = useStore();
  const [view, setView] = useState<'apply' | 'officer'>(() => {
    // The Lender Portal sends officers straight to the review queue.
    const v = sessionStorage.getItem('centimo.loansView');
    sessionStorage.removeItem('centimo.loansView');
    return v === 'officer' ? 'officer' : 'apply';
  });
  const credit = useMemo(() => scoreBusiness(state.profile, state.entries), [state.profile, state.entries]);
  const [form, setForm] = useState({ amount: String(credit.recommendedLoan || 30000), termMonths: '12', annualRate: '20', purpose: '', docs: ['Valid ID', 'Bookkeeping records (Centimo)'] as string[] });
  const [selected, setSelected] = useState<string | null>(state.loans[0]?.id ?? null);

  const amount = Number(form.amount) || 0;
  const term = Number(form.termMonths) || 1;
  const rate = (Number(form.annualRate) || 0) / 100;
  const pay = monthlyPayment(amount, rate, term);
  const affordable = pay <= credit.affordableMonthlyPayment;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!amount || !form.purpose.trim()) return;
    if (!(await requireVerified('Before your application and records go to the lender,'))) return;
    if (!(await requirePin('business', state.account.pinSalt, state.account.pinHash, 'Enter your PIN to apply', 'Your application and records go to the lender.'))) return;
    const loan: LoanApp = {
      id: `L-${1000 + state.loans.length + 1}`,
      createdAt: today(),
      applicant: state.profile.owner,
      business: state.profile.businessName,
      amount,
      termMonths: term,
      annualRate: rate,
      purpose: form.purpose.trim(),
      docs: form.docs,
      status: 'submitted',
      creditScore: credit.score,
      paymentsMade: 0,
    };
    update((s) => ({ ...s, loans: [loan, ...s.loans] }));
    setForm((f) => ({ ...f, purpose: '' }));
    setSelected(loan.id);
    setView('officer');
  };

  const setLoan = (id: string, patch: Partial<LoanApp>) => update((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const loan = state.loans.find((l) => l.id === selected);

  return (
    <div className="grid">
      <div className="seg span-2 wide">
        <button className={view === 'apply' ? 'on' : ''} onClick={() => setView('apply')}><User size={16} className="ico" aria-hidden /> Borrower: apply</button>
        <button className={view === 'officer' ? 'on' : ''} onClick={() => setView('officer')}><Landmark size={16} className="ico" aria-hidden /> Loan officer: review ({state.loans.filter((l) => l.status === 'submitted' || l.status === 'review').length})</button>
      </div>

      {view === 'apply' && (
        <>
          <Card title="Loan application">
            <form className="form" onSubmit={submit}>
              <Field label={`Amount (${cur()})`}><input type="number" min="1000" step="500" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
              <div className="row">
                <Field label="Term (months)">
                  <select value={form.termMonths} onChange={(e) => setForm({ ...form, termMonths: e.target.value })}>
                    {[3, 6, 9, 12, 18, 24, 36].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </Field>
                <Field label="Interest (% per year)"><input type="number" min="0" max="60" step="0.5" value={form.annualRate} onChange={(e) => setForm({ ...form, annualRate: e.target.value })} /></Field>
              </div>
              <Field label="What is the loan for?"><textarea required rows={2} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g. Buy a chest freezer to sell frozen goods" /></Field>
              <fieldset className="checks">
                <legend>Documents attached</legend>
                {DOCS.map((d) => (
                  <label key={d}>
                    <input type="checkbox" checked={form.docs.includes(d)} onChange={(e) => setForm({ ...form, docs: e.target.checked ? [...form.docs, d] : form.docs.filter((x) => x !== d) })} /> {d}
                  </label>
                ))}
              </fieldset>
              <button className="btn">Submit application</button>
            </form>
          </Card>
          <Card title="Your payment preview">
            <div className="stats">
              <Stat label="Monthly payment" value={php2(pay)} tone={affordable ? 'good' : 'bad'} sub={affordable ? 'Fits your budget' : `Above your comfortable ${php(credit.affordableMonthlyPayment)}/mo`} />
              <Stat label="Total interest" value={php(pay * term - amount)} />
              <Stat label="Total to repay" value={php(pay * term)} />
              <Stat label="Your score" value={credit.score} sub={credit.grade} />
            </div>
            <p className="note"><AlertTriangle size={15} className="ico" aria-hidden /> Legit lenders never ask for an upfront “processing fee” before releasing your loan. Check that lenders are registered with the SEC or BSP.</p>
          </Card>
        </>
      )}

      {view === 'officer' && (
        <>
          <Card title="Applications" className="span-2">
            {state.loans.length === 0 ? <Empty>No applications yet.</Empty> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>ID</th><th>Applicant</th><th className="num">Amount</th><th>Term</th><th>Score</th><th>Docs</th><th>Status</th></tr></thead>
                  <tbody>
                    {state.loans.map((l) => (
                      <tr key={l.id} className={`clickable ${l.id === selected ? 'selected' : ''}`} onClick={() => setSelected(l.id)}>
                        <td>{l.id}</td>
                        <td>{l.applicant}<br /><small className="muted">{l.business}</small></td>
                        <td className="num">{php(l.amount)}</td>
                        <td>{l.termMonths} mo</td>
                        <td>{l.creditScore ?? '—'}</td>
                        <td>{l.docs.length}/{DOCS.length}</td>
                        <td><Badge kind={l.status === 'rejected' ? 'critical' : l.status === 'disbursed' || l.status === 'approved' ? 'good' : 'neutral'}>{STATUS_LABEL[l.status]}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {loan && <LoanDetail loan={loan} onChange={(p) => setLoan(loan.id, p)} />}
        </>
      )}
    </div>
  );
}

function LoanDetail({ loan, onChange }: { loan: LoanApp; onChange: (p: Partial<LoanApp>) => void }) {
  const rows = amortization(loan.amount, loan.annualRate, loan.termMonths);
  const pay = rows[0]?.payment ?? 0;
  const missing = DOCS.filter((d) => !loan.docs.includes(d));
  const risk = loan.creditScore === undefined ? 'neutral' : loan.creditScore >= 670 ? 'good' : loan.creditScore >= 580 ? 'warning' : 'critical';
  const step = STATUS_FLOW.indexOf(loan.status);
  const nextDue = loan.disbursedAt ? addMonths(loan.disbursedAt, loan.paymentsMade + 1) : null;
  const overdue = nextDue !== null && nextDue < today() && loan.paymentsMade < loan.termMonths;

  return (
    <>
      <Card title={`${loan.id} · ${loan.applicant}`}>
        <div className="steps">
          {STATUS_FLOW.map((s, i) => <span key={s} className={loan.status === 'rejected' ? (i === 0 ? 'done' : '') : i <= step ? 'done' : ''}>{STATUS_LABEL[s]}</span>)}
        </div>
        <p><b>Purpose:</b> {loan.purpose}</p>
        <p><b>Credit score:</b> {loan.creditScore ?? 'Not computed'} <Badge kind={risk}>{risk === 'good' ? 'Low risk' : risk === 'warning' ? 'Medium risk' : risk === 'critical' ? 'High risk' : 'Unscored'}</Badge></p>
        <p><b>Monthly payment:</b> {php2(pay)} for {loan.termMonths} months at {(loan.annualRate * 100).toFixed(1)}%/yr</p>
        {missing.length > 0 && <p className="note warn">Missing documents: {missing.join(', ')}</p>}
        <Field label="Officer notes">
          <textarea rows={2} value={loan.officerNotes ?? ''} onChange={(e) => onChange({ officerNotes: e.target.value })} />
        </Field>
        <div className="row wrap">
          {loan.status === 'submitted' && <button className="btn" onClick={() => onChange({ status: 'review' })}>Start review</button>}
          {loan.status === 'review' && <><button className="btn" onClick={() => onChange({ status: 'approved' })}>Approve</button><button className="btn danger" onClick={() => onChange({ status: 'rejected' })}>Reject</button></>}
          {loan.status === 'approved' && <button className="btn" onClick={() => onChange({ status: 'disbursed', disbursedAt: today() })}>Mark disbursed</button>}
          {loan.status === 'disbursed' && loan.paymentsMade < loan.termMonths && <button className="btn" onClick={() => onChange({ paymentsMade: loan.paymentsMade + 1 })}>Record payment #{loan.paymentsMade + 1}</button>}
        </div>
        {loan.status === 'disbursed' && (
          <p className={`note ${overdue ? 'bad' : ''}`}>
            {loan.paymentsMade >= loan.termMonths ? <><CheckCircle2 size={15} className="ico" aria-hidden /> Fully paid</> : <>{overdue ? <CircleAlert size={15} className="ico" aria-hidden /> : <CalendarClock size={15} className="ico" aria-hidden />} {`${overdue ? 'Overdue' : 'Next payment'}: ${php2(pay)} due ${nextDue} · SMS reminder ${overdue ? 'sent' : 'scheduled 3 days before'}`}</>}
          </p>
        )}
      </Card>
      <Card title="Amortization schedule">
        <div className="table-wrap short">
          <table>
            <thead><tr><th>#</th><th className="num">Payment</th><th className="num">Interest</th><th className="num">Principal</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.n} className={r.n <= loan.paymentsMade ? 'paid' : ''}>
                  <td>{r.n}</td><td className="num">{php2(r.payment)}</td><td className="num">{php2(r.interest)}</td><td className="num">{php2(r.principal)}</td><td className="num">{php2(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
