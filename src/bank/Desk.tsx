import { useMemo, useState } from 'react';
import { BackupReminder } from '../components/Backup';
import { ChevronRight, ClipboardList, HandCoins, PhoneCall, SearchCheck } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { addDaysISO, assess, daysBetweenISO, earlyWarnings, loanPosition } from '../lib/bank';
import { php, today } from '../lib/format';
import { Card, Empty } from '../components/ui';
import { LoanDrawer, RecordBadge, RiskBadge, WarningRow } from './parts';
import { bankGo } from './BankApp';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const REC = { approve: 'Approve', review: 'Look closer', decline: 'Decline' } as const;

/**
 * The loan officer's dashboard: today's work, not the whole bank. What to decide, whose records to
 * double-check, who to collect from and who to call. Managers get the bank dashboard instead.
 */
export default function Desk() {
  const { bank, loans, borrowers, borrower } = useBank();
  const t = today();
  const [open, setOpen] = useState<string | null>(null);
  const week = addDaysISO(t, 7);

  const queue = useMemo(() => loans.filter((l) => l.status === 'submitted' || l.status === 'review')
    .map((l) => ({ l, b: borrower(l.borrowerId)! })).filter((x) => x.b)
    .map((x) => ({ ...x, a: assess(x.l, x.b), waiting: daysBetweenISO(x.l.appliedAt, t) }))
    .sort((a, b) => b.waiting - a.waiting), [loans, borrower, t]);
  const toCheck = queue.filter((x) => x.a.records.level !== 'verified').sort((a, b) => a.a.records.trust - b.a.records.trust);
  const book = useMemo(() => loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, t), b: borrower(l.borrowerId)! })).filter((x) => x.b && !x.p.closed), [loans, borrower, t]);
  const late = book.filter((x) => x.p.daysLate > 0).sort((a, b) => b.p.daysLate - a.p.daysLate);
  const dueWeek = book.filter((x) => !x.p.daysLate && x.p.nextDue && x.p.nextDue <= week).sort((a, b) => (a.p.nextDue ?? '').localeCompare(b.p.nextDue ?? ''));
  const warnings = useMemo(() => earlyWarnings({ loans, borrowers }, t, php).filter((w) => !bank.reviewedSignals.includes(w.id)), [loans, borrowers, t, bank.reviewedSignals]);

  return (
    <div className="home bank-home desk">
      <BackupReminder kind="bank" href="#/bank/settings?backup" />
      <div className="home-head">
        <div>
          <h1>{greeting()}, {bank.officer.split(' ')[0] || 'there'}!</h1>
          <small className="muted">My desk · {bank.role} · {new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</small>
        </div>
        <div className="row"><button className="btn sm" onClick={() => bankGo('applications')}>Open the queue</button></div>
      </div>

      <div className="desk-kpis">
        <button className="desk-kpi" onClick={() => bankGo('applications')}><ClipboardList size={18} /><b>{queue.length}</b><span>to decide</span><small>{queue.filter((x) => x.waiting >= 5).length} waiting 5+ days</small></button>
        <button className="desk-kpi warn" onClick={() => document.getElementById('desk-check')?.scrollIntoView({ behavior: 'smooth' })}><SearchCheck size={18} /><b>{toCheck.length}</b><span>records to double-check</span><small>{toCheck.filter((x) => x.a.records.level === 'doubtful').length} look padded</small></button>
        <button className="desk-kpi" onClick={() => bankGo('collections')}><HandCoins size={18} /><b>{php(dueWeek.reduce((a, x) => a + x.p.installment, 0))}</b><span>to collect this week</span><small>{dueWeek.length} payments due</small></button>
        <button className="desk-kpi" onClick={() => bankGo('collections')}><PhoneCall size={18} /><b>{late.length}</b><span>borrowers to call</span><small>{php(late.reduce((a, x) => a + x.p.arrears, 0))} past due</small></button>
      </div>

      <div className="grid">
        <Card title="Decide next" action={<a href="#/bank/applications" className="link">All {queue.length} <ChevronRight size={14} /></a>}>
          {queue.length === 0 ? <Empty>No applications waiting. Nice.</Empty> : (
            <ul className="desk-list">
              {queue.slice(0, 6).map(({ l, b, a, waiting }) => (
                <li key={l.id}><button onClick={() => setOpen(l.id)}>
                  <span><b>{b.business}</b><small className="muted">{php(l.amount)} · waiting {waiting} d</small></span>
                  <span className="desk-tags"><RiskBadge score={b.score} /><RecordBadge rc={a.records} short /><em className={`rec rec-${a.recommendation}`}>{REC[a.recommendation]}</em></span>
                </button></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Check these records first" className="desk-check">
          <div id="desk-check" />
          {toCheck.length === 0 ? <Empty>Every application in the queue is backed by statements.</Empty> : (
            <ul className="desk-list">
              {toCheck.slice(0, 5).map(({ l, b, a }) => (
                <li key={l.id}><button onClick={() => setOpen(l.id)}>
                  <span><b>{b.business}</b><small className="muted">{a.records.flags[0]?.title ?? a.records.summary}</small></span>
                  <span className="desk-tags"><RecordBadge rc={a.records} /><small className="muted">{a.records.trust}/100</small></span>
                </button></li>
              ))}
            </ul>
          )}
          <p className="fine">Record check: how much of the sales is proven by bank or e-wallet statements, and signs of padding. Open one to see what to ask for.</p>
        </Card>

        <Card title="Call today" action={<a href="#/bank/collections" className="link">Collections <ChevronRight size={14} /></a>}>
          {late.length === 0 ? <Empty>No one is late.</Empty> : (
            <ul className="desk-list">
              {late.slice(0, 5).map(({ l, b, p }) => (
                <li key={l.id}><button onClick={() => setOpen(l.id)}>
                  <span><b>{b.name}</b><small className="muted">{b.business}</small></span>
                  <span className="desk-tags"><b className="req">{p.daysLate} days late</b><small className="muted">{php(p.arrears)}</small></span>
                </button></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Due this week">
          {dueWeek.length === 0 ? <Empty>Nothing due in the next 7 days.</Empty> : (
            <ul className="desk-list">
              {dueWeek.slice(0, 5).map(({ l, b, p }) => (
                <li key={l.id}><button onClick={() => setOpen(l.id)}>
                  <span><b>{b.name}</b><small className="muted">{b.business}</small></span>
                  <span className="desk-tags"><b>{php(p.installment)}</b><small className="muted">{p.nextDue}</small></span>
                </button></li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Early warnings on your borrowers" className="span-2" action={<a href="#/bank/warnings" className="link">All {warnings.length} <ChevronRight size={14} /></a>}>
          {warnings.length === 0 ? <Empty>No warnings.</Empty> : warnings.slice(0, 4).map((w) => <WarningRow key={w.id} w={w} borrower={borrowers.find((b) => b.id === w.borrowerId)} onOpen={() => (w.loanId ? setOpen(w.loanId) : bankGo('warnings'))} />)}
        </Card>
      </div>
      {open && <LoanDrawer loanId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
