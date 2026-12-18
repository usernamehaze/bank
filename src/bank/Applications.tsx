import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { assess, daysBetweenISO, recordCheckOf } from '../lib/bank';
import { php, today } from '../lib/format';
import { Empty, Stat } from '../components/ui';
import { LoanDrawer, RecordBadge, RiskBadge, SourceChip, StatusPill } from './parts';
import type { LoanStatus } from '../lib/types';

const TABS: { id: string; label: string; statuses: LoanStatus[] }[] = [
  { id: 'queue', label: 'To review', statuses: ['submitted', 'review'] },
  { id: 'approved', label: 'Approved', statuses: ['approved'] },
  { id: 'active', label: 'Disbursed', statuses: ['disbursed'] },
  { id: 'declined', label: 'Declined', statuses: ['rejected'] },
];
const REC = { approve: 'Approve', review: 'Look closer', decline: 'Decline' } as const;

export default function Applications() {
  const { loans, borrower } = useBank();
  const [tab, setTab] = useState('queue');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'score' | 'waiting' | 'amount'>('score');
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(window.location.hash.split('?')[1]).get('l'));
  const t = today();
  const rows = useMemo(() => {
    const st = TABS.find((x) => x.id === tab)!.statuses;
    const ql = q.trim().toLowerCase();
    return loans.filter((l) => st.includes(l.status)).map((l) => ({ l, b: borrower(l.borrowerId)! })).filter((x) => x.b && (!ql || `${x.b.business} ${x.b.name} ${x.l.id}`.toLowerCase().includes(ql)))
      .map((x) => ({ ...x, a: assess(x.l, x.b), waiting: daysBetweenISO(x.l.appliedAt, t) }))
      .sort((a, b) => (sort === 'score' ? b.b.score - a.b.score : sort === 'waiting' ? b.waiting - a.waiting : b.l.amount - a.l.amount));
  }, [loans, borrower, tab, q, sort, t]);
  const queue = loans.filter((l) => l.status === 'submitted' || l.status === 'review');
  const count = (id: string) => loans.filter((l) => TABS.find((x) => x.id === id)!.statuses.includes(l.status)).length;
  const queueChecks = queue.map((l) => borrower(l.borrowerId)).filter(Boolean).map((b) => recordCheckOf(b!));
  const avgWait = queue.length ? queue.reduce((a, l) => a + daysBetweenISO(l.appliedAt, t), 0) / queue.length : 0;

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="To review" value={queue.length} sub={`${php(queue.reduce((a, l) => a + l.amount, 0))} requested`} />
        <Stat label="Average wait" value={`${avgWait.toFixed(1)} days`} sub="since applying" />
        <Stat label="Records to double-check" value={queueChecks.filter((r) => r.level !== 'verified').length} sub={`${queueChecks.filter((r) => r.level === 'doubtful').length} look padded`} tone={queueChecks.some((r) => r.level === 'doubtful') ? 'warn' : undefined} />
        <Stat label="Approved, to disburse" value={count('approved')} />
      </div>
      <section className="card span-2">
        <div className="act-tools">
          <div className="chips scroll">{TABS.map((x) => <button key={x.id} className={`chip ${tab === x.id ? 'on' : ''}`} onClick={() => setTab(x.id)}>{x.label} ({count(x.id)})</button>)}</div>
          <label className="act-search"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search applicants" aria-label="Search applicants" /></label>
          <label className="act-status">Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort"><option value="score">Best score first</option><option value="waiting">Waiting longest</option><option value="amount">Largest amount</option></select>
          </label>
        </div>
        {rows.length === 0 ? <Empty>Nothing here.</Empty> : (
          <div className="table-wrap">
            <table className="act-table bank-table apps-table">
              <thead><tr><th>Applicant</th><th className="num">Amount</th><th>Score</th><th>Records</th><th className="hide-sm">Share of profit</th><th className="hide-sm">Documents</th><th className="hide-sm">Waiting</th><th>{tab === 'queue' ? 'Suggested' : 'Status'}</th></tr></thead>
              <tbody>
                {rows.map(({ l, b, a, waiting }, i) => (
                  <tr key={l.id} onClick={() => setOpen(l.id)} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                    <td><b>{b.business}</b><small className="muted">{b.name} · {l.id}</small><SourceChip source={l.source} /></td>
                    <td className="num nowrap"><b>{php(l.amount)}</b><small className="muted">{l.termMonths} months</small></td>
                    <td><RiskBadge score={b.score} /></td>
                    <td><RecordBadge rc={a.records} short /></td>
                    <td className={`hide-sm ${a.dsr > 0.45 ? 'req' : ''}`}>{a.dsr > 5 ? '—' : `${Math.round(a.dsr * 100)}%`}</td>
                    <td className="hide-sm"><span className="docs-meter"><i style={{ width: `${a.docsDone * 100}%` }} /></span><small className="muted">{l.docs.length}/{l.docs.length + l.missingDocs.length}</small></td>
                    <td className="hide-sm nowrap">{waiting} d</td>
                    <td>{tab === 'queue' ? <span className={`rec rec-${a.recommendation}`}>{REC[a.recommendation]}</span> : <StatusPill status={l.status} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="fine">Suggestions come from score, affordability, documents and the record check (how much of the sales is proven by statements). Your officers make every decision.</p>
      </section>
      {open && <LoanDrawer loanId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
