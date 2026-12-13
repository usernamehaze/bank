import { useMemo, useState } from 'react';
import { HandCoins, MessageSquareText, X } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { addDaysISO, loanPosition, portfolio, type BankLoan } from '../lib/bank';
import { php, php2, today } from '../lib/format';
import { Empty, Stat } from '../components/ui';
import { LoanDrawer, ReminderSheet, RiskBadge, useEscape } from './parts';

type Tab = 'due' | 'late' | 'paid';

export default function Collections() {
  const { loans, borrowers, borrower, patchLoan } = useBank();
  const { flash } = useStore();
  const t = today();
  const [tab, setTab] = useState<Tab>('late');
  const [open, setOpen] = useState<string | null>(null);
  const [remind, setRemind] = useState<string | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const pf = portfolio({ loans, borrowers }, t);
  const live = useMemo(() => loans.filter((l) => l.status === 'disbursed').map((l) => ({ l, p: loanPosition(l, t), b: borrower(l.borrowerId)! })).filter((x) => x.b && !x.p.closed), [loans, borrower, t]);
  const in7 = addDaysISO(t, 7);
  const late = live.filter((x) => x.p.daysLate > 0).sort((a, b) => b.p.daysLate - a.p.daysLate);
  const due = live.filter((x) => !x.p.daysLate && x.p.nextDue && x.p.nextDue <= in7).sort((a, b) => a.p.nextDue!.localeCompare(b.p.nextDue!));
  const month = t.slice(0, 7);
  const paid = loans.flatMap((l) => l.payments.filter((p) => p.date.startsWith(month)).map((p) => ({ l, p, b: borrower(l.borrowerId) }))).sort((a, b) => b.p.date.localeCompare(a.p.date));
  const maxAge = Math.max(1, ...pf.aging.map((a) => a.amount));
  const rows = tab === 'late' ? late : due;

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Past due" value={php(pf.arrears)} sub={`${late.length} loans`} tone={late.length ? 'bad' : 'good'} />
        <Stat label="Due in 7 days" value={php(pf.dueNext7.amount)} sub={`${pf.dueNext7.count} payments`} />
        <Stat label="Collected this month" value={php(pf.collectedThisMonth)} sub={`${paid.length} payments`} tone="good" />
        <Stat label="PAR 30" value={`${(pf.par30 * 100).toFixed(1)}%`} sub={`${php(pf.par30Amount)} at risk`} tone={pf.par30 > 0.05 ? 'bad' : undefined} />
      </div>
      <section className="card">
        <h3>Aging of the loan book</h3>
        <ul className="aging">
          {pf.aging.map((a, i) => (
            <li key={a.id}><span>{a.label}<small className="muted">{a.count} loans</small></span><span className="aging-bar"><i className={i === 0 ? 'ok' : i > 1 ? 'bad' : ''} style={{ width: `${(a.amount / maxAge) * 100}%`, animationDelay: `${i * 60}ms` }} /></span><b>{php(a.amount)}</b></li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h3>How to use this page</h3>
        <ol className="how-list">
          <li>Start with <b>Past due</b>, oldest first. Send a reminder in the member's own language.</li>
          <li>When cash or a transfer comes in, press <b>Record payment</b>. The schedule updates at once.</li>
          <li>Check <b>Due in 7 days</b> each Monday. A friendly nudge before the due date keeps loans current.</li>
        </ol>
      </section>
      <section className="card span-2">
        <div className="chips scroll">
          <button className={`chip ${tab === 'late' ? 'on' : ''}`} onClick={() => setTab('late')}>Past due ({late.length})</button>
          <button className={`chip ${tab === 'due' ? 'on' : ''}`} onClick={() => setTab('due')}>Due in 7 days ({due.length})</button>
          <button className={`chip ${tab === 'paid' ? 'on' : ''}`} onClick={() => setTab('paid')}>Paid this month ({paid.length})</button>
        </div>
        {tab === 'paid' ? (paid.length === 0 ? <Empty>No payments yet this month.</Empty> : (
          <div className="table-wrap"><table className="act-table bank-table">
            <thead><tr><th>Date</th><th>Borrower</th><th className="hide-sm">Loan</th><th className="num">Amount</th></tr></thead>
            <tbody>{paid.map(({ l, p, b }, i) => <tr key={`${l.id}-${i}`} onClick={() => setOpen(l.id)}><td className="nowrap">{p.date}</td><td><b>{b?.business}</b><small className="muted">{b?.name}</small></td><td className="hide-sm">{l.id}</td><td className="num"><b className="pos">{php2(p.amount)}</b></td></tr>)}</tbody>
          </table></div>
        )) : rows.length === 0 ? <Empty>{tab === 'late' ? 'No loans are past due.' : 'Nothing due in the next 7 days.'}</Empty> : (
          <div className="table-wrap"><table className="act-table bank-table coll-table">
            <thead><tr><th>Borrower</th><th className="hide-sm">Score</th><th className="num">{tab === 'late' ? 'Past due' : 'Due'}</th><th className="hide-sm">{tab === 'late' ? 'Late' : 'Date'}</th><th className="hide-sm">Last reminder</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map(({ l, p, b }, i) => (
                <tr key={l.id} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }} onClick={() => setOpen(l.id)}>
                  <td><b>{b.business}</b><small className="muted">{b.name} · {l.id}</small></td>
                  <td className="hide-sm"><RiskBadge score={b.score} /></td>
                  <td className="num nowrap"><b>{php2(p.arrears || p.installment)}</b><small className="muted show-sm">{p.daysLate ? `${p.daysLate} days late` : p.nextDue}</small></td>
                  <td className="nowrap hide-sm">{p.daysLate ? <span className={`status ${p.daysLate > 30 ? 'overdue' : 'pending'}`}>{p.daysLate} days</span> : p.nextDue}</td>
                  <td className="hide-sm nowrap muted">{l.reminders?.length ? l.reminders[l.reminders.length - 1] : '—'}</td>
                  <td onClick={(e) => e.stopPropagation()}><div className="row-actions">
                    <button className="btn sm" onClick={() => setPaying(l.id)}><HandCoins size={14} /> <span className="hide-sm">Record payment</span></button>
                    <button className="btn sm ghost" onClick={() => setRemind(l.id)} aria-label="Send reminder"><MessageSquareText size={14} /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
      {open && <LoanDrawer loanId={open} onClose={() => setOpen(null)} />}
      {remind && (() => { const l = loans.find((x) => x.id === remind)!; const b = borrower(l.borrowerId)!; return <ReminderSheet loan={l} borrower={b} onClose={() => setRemind(null)} onSent={() => { patchLoan(l.id, { reminders: [...(l.reminders ?? []), t] }); flash('Reminder sent', b.name); setRemind(null); }} />; })()}
      {paying && <PaymentSheet loan={loans.find((x) => x.id === paying)!} onClose={() => setPaying(null)} onSave={(amount, date) => {
        const l = loans.find((x) => x.id === paying)!;
        patchLoan(l.id, { payments: [...l.payments, { date, amount }] });
        flash('Payment recorded', `${php2(amount)} · ${borrower(l.borrowerId)?.business}`);
        setPaying(null);
      }} />}
    </div>
  );
}

function PaymentSheet({ loan, onClose, onSave }: { loan: BankLoan; onClose: () => void; onSave: (amount: number, date: string) => void }) {
  useEscape(onClose);
  const p = loanPosition(loan, today());
  const [amount, setAmount] = useState(String(Math.round((p.arrears || p.installment) * 100) / 100));
  const [date, setDate] = useState(today());
  const n = Number(amount);
  return (
    <div className="sheet-backdrop center-modal" onClick={onClose}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Record payment" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (n > 0) onSave(n, date); }}>
        <div className="row-between"><h3>Record payment · {loan.id}</h3><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="seg">
          <button type="button" className={n === Math.round(p.installment * 100) / 100 ? 'on' : ''} onClick={() => setAmount(String(Math.round(p.installment * 100) / 100))}>One payment {php(p.installment)}</button>
          {p.arrears > p.installment && <button type="button" className={n === Math.round(p.arrears * 100) / 100 ? 'on' : ''} onClick={() => setAmount(String(Math.round(p.arrears * 100) / 100))}>All past due {php(p.arrears)}</button>}
        </div>
        <label className="field"><span>Amount received</span><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="field"><span>Date received</span><input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></label>
        <button className="btn block" disabled={!(n > 0)}>Save payment</button>
      </form>
    </div>
  );
}
