import { useMemo, useState } from 'react';
import { requirePin } from '../components/PinPrompt';
import { BackupReminder } from '../components/Backup';
import { ArrowUpRight, ChevronRight, Download } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { addMonthsISO, earlyWarnings, lendingFlow, loanPosition, portfolio, assess, recordCheckOf } from '../lib/bank';
import { download, php, today, toCSV } from '../lib/format';
import { Card, CountUp } from '../components/ui';
import { FlowChart } from '../components/FlowChart';
import { LoanDrawer, RecordBadge, RiskBadge, WarningRow } from './parts';
import { bankGo } from './BankApp';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export default function Portfolio() {
  const { bank, loans, borrowers, borrower } = useBank();
  const t = today();
  const pf = useMemo(() => portfolio({ loans, borrowers }, t), [loans, borrowers, t]);
  const flow = useMemo(() => lendingFlow(loans, t), [loans, t]);
  const warnings = useMemo(() => earlyWarnings({ loans, borrowers }, t, php).filter((w) => !bank.reviewedSignals.includes(w.id)), [loans, borrowers, t, bank.reviewedSignals]);
  const [open, setOpen] = useState<string | null>(null);
  const queue = loans.filter((l) => l.status === 'submitted' || l.status === 'review')
    .map((l) => ({ l, b: borrower(l.borrowerId)! })).filter((x) => x.b).sort((a, b) => b.b.score - a.b.score);
  const due = loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, t), b: borrower(l.borrowerId)! }))
    .filter((x) => x.b && !x.p.closed && (x.p.daysLate > 0 || (x.p.nextDue && x.p.nextDue <= new Date(Date.parse(t) + 7 * 864e5).toISOString().slice(0, 10))))
    .sort((a, b) => b.p.daysLate - a.p.daysLate || (a.p.nextDue ?? '').localeCompare(b.p.nextDue ?? ''));
  const riskTotal = pf.risk.reduce((a, r) => a + r.amount, 0) || 1;
  const agingMax = Math.max(1, ...pf.aging.map((a) => a.amount));
  const stages = [['submitted', 'New'], ['review', 'In review'], ['approved', 'Approved'], ['disbursed', 'Active']] as const;
  const stageMax = Math.max(1, ...stages.map(([s]) => pf.pipeline[s]));
  const lastMonthSameDay = addMonthsISO(t, -1);
  const collectedPrev = loans.flatMap((l) => l.payments).filter((p) => p.date.slice(0, 7) === lastMonthSameDay.slice(0, 7) && p.date <= lastMonthSameDay).reduce((a, p) => a + p.amount, 0);
  const collChange = collectedPrev ? (pf.collectedThisMonth - collectedPrev) / collectedPrev : 0;

  // Bank level: how much of the loan book rests on proven records, and how each officer's desk looks.
  const active = loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, t), b: borrower(l.borrowerId) })).filter((x) => x.b && !x.p.closed);
  const quality = (['verified', 'check', 'doubtful'] as const).map((lv) => {
    const xs = active.filter((x) => recordCheckOf(x.b!).level === lv);
    return { lv, count: xs.length, amount: xs.reduce((a, x) => a + x.p.outstanding, 0) };
  });
  const qTotal = quality.reduce((a, q) => a + q.amount, 0) || 1;
  const team = officerTeam(bank.officer).map((name, i) => {
    const mine = loans.filter((l) => officerIndex(l.id) === i);
    const pos = mine.filter((l) => l.status === 'disbursed').map((l) => loanPosition(l, t));
    return {
      name,
      queue: mine.filter((l) => l.status === 'submitted' || l.status === 'review').length,
      late: pos.filter((p) => p.daysLate > 0).length,
      outstanding: pos.reduce((a, p) => a + p.outstanding, 0),
      padded: mine.filter((l) => (l.status === 'submitted' || l.status === 'review') && borrower(l.borrowerId) && recordCheckOf(borrower(l.borrowerId)!).level === 'doubtful').length,
    };
  });

  const exportCsv = async () => (await requirePin('bank', bank.pinSalt, bank.pinHash, 'Enter your PIN to export the loan book', 'The file has every borrower’s name and balance.')) && download(`portfolio-${t}.csv`, toCSV(loans.filter((l) => l.status === 'disbursed').map((l) => {
    const p = loanPosition(l, t); const b = borrower(l.borrowerId);
    return { loan: l.id, borrower: b?.name, business: b?.business, score: b?.score, amount: l.amount, term: l.termMonths, disbursed: l.disbursedAt, outstanding: Math.round(p.outstanding), paid: p.paidCount, days_late: p.daysLate, arrears: Math.round(p.arrears) };
  })));

  return (
    <div className="home bank-home">
      <BackupReminder kind="bank" href="#/bank/settings?backup" />
      <div className="home-head">
        <div>
          <h1>{greeting()}, {bank.officer.split(' ')[0] || 'there'}!</h1>
          <span className="dash-kind">Bank dashboard · {bank.role}</span>
          <small className="muted">{bank.institution} · {new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}</small>
        </div>
        <div className="row">
          <button className="btn ghost sm" onClick={exportCsv}><Download size={15} /> Export loan book</button>
          <button className="btn sm" onClick={() => bankGo('applications')}>Review {queue.length} applications</button>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi kpi-hero">
          <div className="kpi-top"><span>Loans outstanding</span><em className="kpi-badge">{pf.activeLoans} active</em></div>
          <p className="kpi-val"><CountUp value={pf.outstanding} format={php} /></p>
          <small>Principal still owed · {php(pf.disbursedThisMonth)} lent this month</small>
          <a className="kpi-foot" href="#/bank/borrowers">See borrowers <ChevronRight size={15} /></a>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>Collected this month</span>{collectedPrev > 0 && Math.abs(collChange) >= 0.005 && <em className={`kpi-badge ${collChange >= 0 ? 'up' : ''}`}><ArrowUpRight size={13} />{(collChange * 100).toFixed(1)}%</em>}</div>
          <p className="kpi-val"><CountUp value={pf.collectedThisMonth} format={php} /></p>
          <small className="muted">vs {php(collectedPrev)} by this day last month</small>
          <a className="kpi-foot" href="#/bank/collections">Collections <ChevronRight size={15} /></a>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>Due in 7 days</span><em className="kpi-badge">{pf.dueNext7.count} loans</em></div>
          <p className="kpi-val"><CountUp value={pf.dueNext7.amount} format={php} /></p>
          <small className="muted">{php(pf.arrears)} already past due</small>
          <a className="kpi-foot" href="#/bank/collections">Send reminders <ChevronRight size={15} /></a>
        </div>
        <div className="kpi">
          <div className="kpi-top"><span>Portfolio at risk</span><em className={`kpi-badge ${pf.par30 > 0.05 ? 'warn' : 'up'}`}>PAR 30</em></div>
          <p className="kpi-val"><CountUp value={pf.par30 * 100} format={(n) => `${n.toFixed(1)}%`} /></p>
          <small className="muted">{php(pf.par30Amount)} over 30 days late</small>
          <a className="kpi-foot" href="#/bank/warnings">Early warnings <ChevronRight size={15} /></a>
        </div>
      </div>

      <div className="widgets">
        <Card title="Lent vs collected" className="wide" action={<span className="muted small">Last 6 months</span>}>
          <FlowChart data={flow} names={['Lent out', 'Collected']} format={php} netLabel={null} />
        </Card>
        <Card title="Risk mix">
          <small className="muted">Outstanding by borrower score</small>
          <div className="risk-bar">{pf.risk.map((r) => <i key={r.band} className={r.band} style={{ width: `${(r.amount / riskTotal) * 100}%` }} title={`${r.band}: ${php(r.amount)}`} />)}</div>
          <ul className="risk-list">
            {pf.risk.map((r) => <li key={r.band}><span className={`dot ${r.band}`} /> <span>{r.band === 'low' ? 'Low risk (680+)' : r.band === 'medium' ? 'Medium (600–679)' : 'High (below 600)'}</span><b>{php(r.amount)}</b><small className="muted">{r.count}</small></li>)}
          </ul>
        </Card>
        <Card title="Aging">
          <small className="muted">Outstanding by days late</small>
          <ul className="aging">
            {pf.aging.map((a, i) => (
              <li key={a.id}><span>{a.label}</span><span className="aging-bar"><i className={i === 0 ? 'ok' : i > 1 ? 'bad' : ''} style={{ width: `${(a.amount / agingMax) * 100}%`, animationDelay: `${i * 70}ms` }} /></span><b>{php(a.amount)}</b></li>
            ))}
          </ul>
        </Card>
        <Card title="Application pipeline" action={<a className="link" href="#/bank/applications">Open →</a>}>
          <ul className="funnel">
            {stages.map(([s, label], i) => <li key={s}><span>{label}</span><span className="funnel-bar"><i style={{ width: `${Math.max(6, (pf.pipeline[s] / stageMax) * 100)}%`, animationDelay: `${i * 80}ms` }}>{pf.pipeline[s]}</i></span></li>)}
          </ul>
          <small className="muted">{pf.pipeline.rejected} declined</small>
        </Card>
        <Card title="Early warnings" action={<a className="link" href="#/bank/warnings">All {warnings.length} →</a>}>
          <div className="stack tight">{warnings.slice(0, 5).map((w) => <WarningRow key={w.id} w={w} borrower={borrower(w.borrowerId)} onOpen={() => bankGo('borrowers', `?b=${w.borrowerId}`)} />)}</div>
        </Card>
        <Card title="To review" action={<a className="link" href="#/bank/applications">Queue →</a>}>
          <ul className="queue-mini">
            {queue.slice(0, 5).map(({ l, b }) => {
              const a = assess(l, b);
              return <li key={l.id}><button onClick={() => setOpen(l.id)}><span><b>{b.business}</b><small className="muted">{php(l.amount)} · {l.termMonths} mo · {a.dsr > 5 ? '—' : `${Math.round(a.dsr * 100)}% of profit`}</small></span><RiskBadge score={b.score} /></button></li>;
            })}
          </ul>
        </Card>
        <Card title="How much of the book is proven" className="book-proof">
          <div className="rc-bar">{quality.map((q) => <i key={q.lv} className={q.lv === 'verified' ? 'proven' : q.lv === 'check' ? 'typed' : 'doubt'} style={{ width: `${(q.amount / qTotal) * 100}%` }} />)}</div>
          <ul className="risk-legend">
            {quality.map((q) => <li key={q.lv}><RecordBadge rc={{ level: q.lv, label: q.lv === 'verified' ? 'Backed by statements' : q.lv === 'check' ? 'Partly proven' : 'Looked padded', summary: '' }} /><b>{php(q.amount)}</b><small className="muted">{q.count} loans</small></li>)}
          </ul>
          <p className="fine">Outstanding loans by the record check of the borrower: proven by bank or e-wallet statements, partly proven, or showing signs of padding.</p>
        </Card>
        <Card title="Your team" action={<span className="muted small">Officers' desks</span>}>
          <div className="table-wrap"><table className="bank-table team-table">
            <thead><tr><th>Officer</th><th className="num">To decide</th><th className="num">Padded?</th><th className="num">Late</th></tr></thead>
            <tbody>{team.map((m) => <tr key={m.name}><td><b>{m.name}</b></td><td className="num">{m.queue}</td><td className={`num ${m.padded ? 'req' : ''}`}>{m.padded}</td><td className={`num ${m.late ? 'req' : ''}`}>{m.late}</td></tr>)}</tbody>
          </table></div>
          <p className="fine">Demo: loans are shared between three fictional officers.</p>
        </Card>
        <Card title="Due & overdue" className="full" action={<a className="link" href="#/bank/collections">Collections →</a>}>
          <div className="table-wrap">
            <table className="act-table bank-table">
              <thead><tr><th>Borrower</th><th className="hide-sm">Loan</th><th className="num">Installment</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {due.slice(0, 6).map(({ l, p, b }) => (
                  <tr key={l.id} onClick={() => setOpen(l.id)}>
                    <td><b>{b.business}</b><small className="muted">{b.name}</small></td>
                    <td className="hide-sm muted">{l.id}</td>
                    <td className="num nowrap">{php(p.installment)}</td>
                    <td className="nowrap">{p.daysLate ? `${p.daysLate} days ago` : p.nextDue}</td>
                    <td><span className={`status ${p.daysLate > 30 ? 'overdue' : p.daysLate ? 'pending' : 'completed'}`}>{p.daysLate > 30 ? 'Over 30 days' : p.daysLate ? 'Late' : 'Due soon'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      {open && <LoanDrawer loanId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Demo team: three fictional loan officers; each loan belongs to one of them. */
export const officerTeam = (_manager: string) => ['Ana Reyes (demo)', 'Marco Lim (demo)', 'Jun Torres (demo)'];
export const officerIndex = (loanId: string) => (Number(loanId.replace(/\D/g, '')) || 0) % 3;
