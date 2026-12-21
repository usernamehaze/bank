import { useMemo, useState } from 'react';
import { useVerifiedView } from '../components/VerifyCode';
import { Link2, MessageSquareText, Search, X } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { bandOf, earlyWarnings, loanPosition, type Borrower, type RiskBand, recordCheckOf } from '../lib/bank';
import { php, today } from '../lib/format';
import { Empty, Gauge } from '../components/ui';
import { BAND_LABEL, LoanDrawer, RecordBadge, RecordCheckPanel, ReminderSheet, RiskBadge, StatusPill, WarningRow, useEscape } from './parts';

export default function Borrowers() {
  const { loans, borrowers } = useBank();
  const [q, setQ] = useState('');
  const [band, setBand] = useState<'all' | RiskBand>('all');
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.hash.split('?')[1]).get('b'));
  const t = today();
  const rows = useMemo(() => borrowers.map((b) => {
    const ls = loans.filter((l) => l.borrowerId === b.id);
    const pos = ls.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, t) })).filter((x) => !x.p.closed);
    const outstanding = pos.reduce((a, x) => a + x.p.outstanding, 0);
    const late = Math.max(0, ...pos.map((x) => x.p.daysLate));
    const next = pos.map((x) => x.p.nextDue).filter(Boolean).sort()[0];
    const applying = ls.some((l) => ['submitted', 'review', 'approved'].includes(l.status));
    return { b, outstanding, late, next, applying, active: pos.length };
  }).filter((r) => (band === 'all' || bandOf(r.b.score) === band) && (!q.trim() || `${r.b.business} ${r.b.name} ${r.b.location}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.late - a.late || b.outstanding - a.outstanding), [borrowers, loans, band, q, t]);

  return (
    <div className="grid">
      <section className="card span-2">
        <div className="act-tools">
          <label className="act-search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search borrowers" aria-label="Search borrowers" /></label>
          <div className="chips scroll">{(['all', 'low', 'medium', 'high'] as const).map((x) => <button key={x} className={`chip ${band === x ? 'on' : ''}`} onClick={() => setBand(x)}>{x === 'all' ? `All (${borrowers.length})` : BAND_LABEL[x]}</button>)}</div>
        </div>
        {rows.length === 0 ? <Empty>No borrowers match.</Empty> : (
          <div className="table-wrap">
            <table className="act-table bank-table">
              <thead><tr><th>Borrower</th><th>Score</th><th>Records</th><th className="num">Outstanding</th><th className="hide-sm">Next due</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map(({ b, outstanding, late, next, applying, active }, i) => (
                  <tr key={b.id} onClick={() => setOpen(b.id)} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                    <td><b>{b.business} {b.sharing && <Link2 size={13} className="ico" aria-label="Shares Centimo records" />}</b><small className="muted">{b.name} · {b.location}</small></td>
                    <td><RiskBadge score={b.score} /></td>
                    <td><RecordBadge rc={recordCheckOf(b)} short /></td>
                    <td className="num nowrap">{outstanding ? php(outstanding) : '—'}</td>
                    <td className="hide-sm nowrap">{next ?? '—'}</td>
                    <td><span className={`status ${late > 30 ? 'overdue' : late ? 'pending' : 'completed'}`}>{late ? `${late} days late` : active ? 'Current' : applying ? 'Applicant' : 'No active loan'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {open && <BorrowerDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function BorrowerDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { loans, borrowers, borrower, patchLoan } = useBank();
  const { flash } = useStore();
  const ok = useVerifiedView('bank', 'To see this member\u2019s personal and money details,', onClose);
  const [loanOpen, setLoanOpen] = useState<string | null>(null);
  const [remind, setRemind] = useState<string | null>(null);
  useEscape(loanOpen || remind ? () => {} : onClose);
  const b = borrower(id) as Borrower | undefined;
  const t = today();
  if (!b || !ok) return null;
  const ls = loans.filter((l) => l.borrowerId === id);
  const signals = earlyWarnings({ loans, borrowers }, t, php).filter((w) => w.borrowerId === id);
  const live = ls.find((l) => l.status === 'disbursed' && !loanPosition(l, t).closed);
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer bank-drawer" role="dialog" aria-modal="true" aria-label={b.business} onClick={(e) => e.stopPropagation()}>
        <div className="row-between drawer-head">
          <span><small className="muted">{b.id} · member since {b.memberSince.slice(0, 7)}</small><h3>{b.business}</h3><small className="muted">{b.name} · {b.industry} · {b.location}</small></span>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="drawer-score">
          <Gauge value={b.score} min={300} max={850} label={BAND_LABEL[bandOf(b.score)]} color={bandOf(b.score) === 'high' ? 'var(--ink)' : 'var(--gold)'} />
          <dl>
            <div><dt>Sales / month</dt><dd>{php(b.avgMonthlySales)}</dd></div>
            <div><dt>Profit / month</dt><dd>{php(b.avgMonthlyNet)}</dd></div>
            <div><dt>Sales trend</dt><dd>{b.salesTrend >= 0 ? '+' : ''}{Math.round(b.salesTrend * 100)}%</dd></div>
            <div><dt>Records</dt><dd>{b.sharing ? 'Shared via Centimo' : 'Not shared'}</dd></div>
          </dl>
        </div>
        {signals.length > 0 && <div className="stack tight">{signals.map((w) => <WarningRow key={w.id} w={w} borrower={b} />)}</div>}
        <RecordCheckPanel b={b} />
        <h4 className="drawer-h">Loans</h4>
        <ul className="loan-list">
          {ls.map((l) => {
            const p = loanPosition(l, t);
            return (
              <li key={l.id}><button onClick={() => setLoanOpen(l.id)}>
                <span><b>{l.id} · {php(l.amount)}</b><small className="muted">{l.purpose}{l.status === 'disbursed' ? ` · ${p.paidCount}/${l.termMonths} paid` : ''}</small></span>
                <StatusPill status={l.status} />
              </button></li>
            );
          })}
        </ul>
        {live && <button className="btn ghost block" onClick={() => setRemind(live.id)}><MessageSquareText size={16} /> Send a payment reminder</button>}
        {loanOpen && <LoanDrawer loanId={loanOpen} onClose={() => setLoanOpen(null)} />}
        {remind && <ReminderSheet loan={ls.find((l) => l.id === remind)!} borrower={b} onClose={() => setRemind(null)} onSent={() => { patchLoan(remind, { reminders: [...(ls.find((l) => l.id === remind)?.reminders ?? []), t] }); flash('Reminder sent', b.name); setRemind(null); }} />}
      </aside>
    </div>
  );
}
