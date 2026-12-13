import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BadgeCheck, Banknote, CheckCircle2, Clock, FileWarning, Link2, MessageSquareText, ShieldAlert, X, XCircle } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { assess, bandOf, earlyWarnings, installmentOf, loanPosition, reminderText, type BankLoan, type Borrower, type RiskBand, type Warning } from '../lib/bank';
import { php, php2, today } from '../lib/format';
import { Gauge, SlideToConfirm } from '../components/ui';
import type { LoanStatus } from '../lib/types';

/** Close a drawer or sheet with the Escape key. */
export function useEscape(onClose: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
}

export const BAND_LABEL: Record<RiskBand, string> = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' };
export function RiskBadge({ score }: { score: number }) {
  const b = bandOf(score);
  return <span className={`risk-badge ${b}`}><b>{score}</b> {BAND_LABEL[b]}</span>;
}
const STATUS_LABEL: Record<LoanStatus, string> = { submitted: 'New', review: 'In review', approved: 'Approved', rejected: 'Declined', disbursed: 'Active' };
export function StatusPill({ status }: { status: LoanStatus }) {
  return <span className={`stage stage-${status}`}>{STATUS_LABEL[status]}</span>;
}
export function SourceChip({ source }: { source: BankLoan['source'] }) {
  return source === 'centimo' ? <span className="src-chip"><Link2 size={12} /> Centimo records</span> : <span className="src-chip plain">Walk-in</span>;
}
export const SEV_ICON = { critical: ShieldAlert, warning: AlertTriangle, info: Clock } as const;

export function WarningRow({ w, borrower, onOpen }: { w: Warning; borrower?: Borrower; onOpen?: () => void }) {
  const Icon = SEV_ICON[w.severity];
  return (
    <button className={`warn-row ${w.severity}`} onClick={onOpen}>
      <span className="warn-icon"><Icon size={16} /></span>
      <span><b>{w.title}</b><small className="muted">{borrower?.business ?? ''} · {w.detail}</small></span>
    </button>
  );
}

/** Application or loan detail, with the decision buttons. */
export function LoanDrawer({ loanId, onClose }: { loanId: string; onClose: () => void }) {
  const { loans, borrower, patchLoan, borrowers, bank } = useBank();
  const { flash } = useStore();
  const l = loans.find((x) => x.id === loanId);
  const b = l ? borrower(l.borrowerId) : undefined;
  useEscape(onClose);
  const [notes, setNotes] = useState(l?.notes ?? '');
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('Repayment would be too heavy for current income');
  const signals = useMemo(() => (b ? earlyWarnings({ loans, borrowers }, today(), php).filter((w) => w.borrowerId === b.id && w.loanId !== l?.id) : []), [b, loans, borrowers, l?.id]);
  if (!l || !b) return null;
  const a = assess(l, b);
  const pos = loanPosition(l, today());
  const t = today();
  const decide = (status: LoanStatus, msg: string, extra: Partial<BankLoan> = {}) => {
    patchLoan(l.id, { status, decidedAt: t, notes: notes || undefined, ...extra });
    flash(msg, `${l.id} · ${b.business}`, 'info');
  };
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer bank-drawer" role="dialog" aria-modal="true" aria-label={`Loan ${l.id}`} onClick={(e) => e.stopPropagation()}>
        <div className="row-between drawer-head">
          <span><small className="muted">{l.id} · applied {l.appliedAt}</small><h3>{b.business}</h3><small className="muted">{b.name} · {b.location}</small></span>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="row gap wrap"><StatusPill status={l.status} /><SourceChip source={l.source} /></div>
        <div className="drawer-score">
          <Gauge value={b.score} min={300} max={850} label={BAND_LABEL[a.band]} color={a.band === 'high' ? 'var(--ink)' : 'var(--gold)'} />
          <dl>
            <div><dt>Amount</dt><dd>{php(l.amount)}</dd></div>
            <div><dt>Term</dt><dd>{l.termMonths} months · {(l.annualRate * 100).toFixed(0)}%/yr</dd></div>
            <div><dt>Monthly payment</dt><dd>{php2(installmentOf(l))}</dd></div>
            <div><dt>Share of profit</dt><dd className={a.dsr > 0.45 ? 'req' : ''}>{a.dsr > 5 ? 'No profit data' : `${Math.round(a.dsr * 100)}%`}</dd></div>
          </dl>
        </div>
        <p className="muted small">For: {l.purpose}</p>

        {l.status === 'disbursed' ? (
          <div className="loan-pos">
            <div><small className="muted">Outstanding</small><b>{php(pos.outstanding)}</b></div>
            <div><small className="muted">Paid</small><b>{pos.paidCount}/{l.termMonths}</b></div>
            <div><small className="muted">{pos.daysLate ? 'Days late' : 'Next due'}</small><b className={pos.daysLate ? 'req' : ''}>{pos.daysLate ? pos.daysLate : pos.nextDue ?? 'Closed'}</b></div>
          </div>
        ) : (
          <div className={`suggest ${a.recommendation}`}>
            <b>{a.recommendation === 'approve' ? <CheckCircle2 size={16} /> : a.recommendation === 'decline' ? <XCircle size={16} /> : <Clock size={16} />} Suggested: {a.recommendation === 'approve' ? 'approve' : a.recommendation === 'decline' ? 'decline' : 'look closer'}</b>
            <ul>{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            <small className="muted">A suggestion from the numbers. The decision is yours.</small>
          </div>
        )}

        <div>
          <h4 className="drawer-h">Documents</h4>
          <ul className="doc-list">
            {l.docs.map((d) => <li key={d}><BadgeCheck size={15} /> {d}</li>)}
            {l.missingDocs.map((d) => <li key={d} className="missing"><FileWarning size={15} /> {d} <em>missing</em></li>)}
          </ul>
        </div>
        <div>
          <h4 className="drawer-h">From the business's records</h4>
          <dl className="mini-dl">
            <div><dt>Average sales / month</dt><dd>{php(b.avgMonthlySales)}</dd></div>
            <div><dt>Average profit / month</dt><dd>{php(b.avgMonthlyNet)}</dd></div>
            <div><dt>Sales trend</dt><dd>{b.salesTrend >= 0 ? '+' : ''}{Math.round(b.salesTrend * 100)}%</dd></div>
            <div><dt>Digital payments</dt><dd>{Math.round(b.digitalShare * 100)}%</dd></div>
            <div><dt>Taxes filed on time</dt><dd>{Math.round(b.filingRate * 100)}%</dd></div>
            <div><dt>Last record</dt><dd>{b.lastRecordDays === 0 ? 'Today' : `${b.lastRecordDays} days ago`}</dd></div>
          </dl>
          {signals.length > 0 && <div className="stack">{signals.slice(0, 4).map((w) => <WarningRow key={w.id} w={w} borrower={b} />)}</div>}
        </div>

        {['submitted', 'review', 'approved'].includes(l.status) && (
          <label className="field"><span>Officer notes</span><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Visible to your team only" /></label>
        )}

        <div className="drawer-actions">
          {l.status === 'submitted' && <button className="btn block" onClick={() => decide('review', 'Moved to review')}>Start review</button>}
          {l.status === 'review' && !declining && (
            <>
              <button className="btn block" onClick={() => decide('approved', 'Loan approved')}><CheckCircle2 size={16} /> Approve {php(l.amount)}</button>
              {l.missingDocs.length > 0 && <button className="btn ghost block" onClick={() => { flash('Document request sent', `${b.name}: ${l.missingDocs.join(', ')}`, 'info'); patchLoan(l.id, { reminders: [...(l.reminders ?? []), t] }); }}><MessageSquareText size={16} /> Request missing documents</button>}
              <button className="btn ghost block" onClick={() => setDeclining(true)}><XCircle size={16} /> Decline</button>
            </>
          )}
          {declining && (
            <div className="stack">
              <label className="field"><span>Reason the applicant will see</span>
                <select value={reason} onChange={(e) => setReason(e.target.value)}>
                  {['Repayment would be too heavy for current income', 'Documents are incomplete', 'Records are too short to assess', 'Existing loans are past due'].map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
              <div className="row gap"><button className="btn" onClick={() => { decide('rejected', 'Application declined', { notes: `${reason}${notes ? ` · ${notes}` : ''}` }); setDeclining(false); }}>Confirm decline</button><button className="btn ghost" onClick={() => setDeclining(false)}>Cancel</button></div>
            </div>
          )}
          {l.status === 'approved' && <SlideToConfirm label={`Slide to disburse ${php(l.amount)}`} doneLabel="Disbursed" onConfirm={() => decide('disbursed', 'Loan disbursed', { disbursedAt: t })} />}
          {l.status === 'rejected' && <button className="btn ghost block" onClick={() => decide('review', 'Reopened for review')}>Reopen</button>}
        </div>
        <p className="fine"><Banknote size={14} /> {bank.institution}</p>
      </aside>
    </div>
  );
}

/** Message a borrower about a payment: pick a language, copy or open the phone's SMS app. */
export function ReminderSheet({ loan, borrower, onClose, onSent }: { loan: BankLoan; borrower: Borrower; onClose: () => void; onSent: () => void }) {
  const { bank } = useBank();
  useEscape(onClose);
  const pos = loanPosition(loan, today());
  const [lang, setLang] = useState<'en' | 'tl' | 'hil'>(bank.reminderLang ?? 'hil');
  const amount = php2(pos.arrears || pos.installment);
  const text = reminderText(lang, borrower.name, amount, pos.daysLate ? 'today (overdue)' : pos.nextDue ?? 'soon', bank.institution);
  return (
    <div className="sheet-backdrop center-modal" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Send reminder" onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h3>Remind {borrower.name.split(' ')[0]}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="seg">{([['hil', 'Hiligaynon'], ['tl', 'Tagalog'], ['en', 'English']] as const).map(([id, l]) => <button key={id} className={lang === id ? 'on' : ''} onClick={() => setLang(id)}>{l}</button>)}</div>
        <p className="reminder-text">{text}</p>
        <div className="row gap wrap">
          <button className="btn" onClick={async () => { try { await navigator.clipboard?.writeText(text); } catch { /* no clipboard permission */ } onSent(); }}>Copy & mark sent</button>
          <a className="btn ghost" href={`sms:?&body=${encodeURIComponent(text)}`} onClick={onSent}>Open SMS app</a>
        </div>
        <p className="fine">Sent from your own phone. Reminders never include links.</p>
      </div>
    </div>
  );
}
