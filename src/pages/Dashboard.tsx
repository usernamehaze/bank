import { useMemo } from 'react';
import { ShieldAlert, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { monthlySummaries } from '../lib/finance';
import { scoreBusiness } from '../lib/creditScore';
import { monthLabel, php, timeAgo } from '../lib/format';
import { go } from '../lib/nav';
import { Badge, BarChart, Card, Empty, Progress, Stat } from '../components/ui';
import { aging, customerBalances } from '../lib/invoices';
import { lowStock } from '../lib/inventory';
import { daysBetween } from '../lib/invoices';
import { today } from '../lib/format';
import { useFilingSchedule } from './Filing';

export default function Dashboard() {
  const { state } = useStore();
  const months = useMemo(() => monthlySummaries(state.entries), [state.entries]);
  const credit = useMemo(() => scoreBusiness(state.profile, state.entries), [state.profile, state.entries]);
  const cur = months[months.length - 1];
  const prev = months[months.length - 2];
  // Compare month-to-date against the same days of last month, so a half-finished month isn't shown as a drop.
  const dayOfMonth = new Date().getDate();
  const prevSameDays = prev
    ? state.entries.filter((e) => e.type === 'sale' && e.date.startsWith(prev.month) && Number(e.date.slice(8, 10)) <= dayOfMonth).reduce((a, e) => a + e.amount, 0)
    : 0;
  const change = cur && prevSameDays > 0 ? (cur.sales - prevSameDays) / prevSameDays : 0;

  const unread = state.alerts.filter((a) => !a.read);
  const criticals = unread.filter((a) => a.severity === 'critical').length;
  const fundTotal = state.fund.contributions.reduce((a, c) => a + c.amount, 0);
  const avgExpenses = months.length ? months.reduce((a, m) => a + m.expenses, 0) / months.length : 0;
  const fundTarget = avgExpenses * state.fund.monthsTarget;
  const activeLoans = state.loans.filter((l) => l.status === 'disbursed');
  const ar = aging(state.invoices, today());
  const overdueOwers = customerBalances(state.customers, state.invoices, today()).filter((c) => c.daysLate > 0).length;
  const low = lowStock(state.products);
  const filing = useFilingSchedule();
  const toFile = filing.rows.filter((r) => ['overdue', 'due-soon', 'ready', 'filed'].includes(r.status));
  const overdueReturns = toFile.filter((r) => r.status === 'overdue').length;
  const nextRet = filing.rows.find((r) => r.status === 'upcoming');
  const nextDeadline = nextRet && { form: nextRet.ret.form, date: nextRet.ret.dueDate };

  return (
    <div className="grid">
      <div className={`banner ${criticals ? 'banner-bad' : unread.length ? 'banner-warn' : 'banner-good'}`}>
        <span className="banner-icon">{criticals ? <ShieldAlert size={30} /> : unread.length ? <AlertTriangle size={30} /> : <ShieldCheck size={30} />}</span>
        <div>
          <b>{criticals ? `${criticals} critical security alert${criticals > 1 ? 's' : ''} need your attention` : unread.length ? `${unread.length} security alert${unread.length > 1 ? 's' : ''} to review` : 'Your account looks safe'}</b>
          <p>Banks and e-wallets will never ask for your OTP, PIN or password through text, call or chat.</p>
        </div>
        <button className="btn" onClick={() => go('security')}>Open Security Center</button>
      </div>

      <div className="stats span-2">
        <Stat label="Sales this month" value={php(cur?.sales ?? 0)} sub={prevSameDays ? `${change >= 0 ? '▲' : '▼'} ${Math.abs(change * 100).toFixed(0)}% vs same days last month` : '—'} tone={change >= 0 ? 'good' : 'bad'} />
        <Stat label="Expenses this month" value={php(cur?.expenses ?? 0)} />
        <Stat label="Net profit this month" value={php(cur?.net ?? 0)} tone={(cur?.net ?? 0) >= 0 ? 'good' : 'bad'} />
        <Stat label="Credit score" value={credit.score} sub={credit.grade} tone={credit.score >= 670 ? 'good' : credit.score >= 580 ? 'warn' : 'bad'} />
      </div>

      <div className="quick-cards span-2">
        <button className="quick" onClick={() => go('invoices')}>
          <small>Utang to collect</small>
          <b>{php(ar.total)}</b>
          <span className={overdueOwers ? 'neg' : 'muted'}>{overdueOwers ? `${overdueOwers} customer(s) overdue` : 'Nothing overdue'}</span>
        </button>
        <button className="quick" onClick={() => go('inventory')}>
          <small>Low stock</small>
          <b>{low.length} item(s)</b>
          <span className={low.length ? 'neg' : 'muted'}>{low.length ? low.slice(0, 2).map((p) => p.name).join(', ') : 'All stocked'}</span>
        </button>
        <button className="quick" onClick={() => go('filing')}>
          <small>Tax filing</small>
          {toFile.length ? (
            <>
              <b>{toFile.length} return{toFile.length > 1 ? 's' : ''} to file</b>
              <span className={overdueReturns ? 'neg' : 'muted'}>{overdueReturns ? `${overdueReturns} overdue · prepared for you` : `${toFile[0].ret.form} prepared for you`}</span>
            </>
          ) : (
            <>
              <b>{nextDeadline ? nextDeadline.form : 'All filed'}</b>
              <span className="muted">{nextDeadline ? `${nextDeadline.date} · in ${daysBetween(today(), nextDeadline.date)} days` : ''}</span>
            </>
          )}
        </button>
        <button className="quick accent" onClick={() => go('pos')}>
          <small>Ready to sell?</small>
          <b>Open Sell</b>
          <span>Tap items, take payment</span>
        </button>
      </div>

      <Card title="Sales vs expenses" className="span-2" action={<button className="link" onClick={() => go('books')}>Open books →</button>}>
        <BarChart
          format={php}
          data={months.map((m) => ({
            label: monthLabel(m.month),
            values: [
              { name: 'Sales', value: m.sales, color: 'var(--gold)' },
              { name: 'Expenses', value: m.expenses, color: 'var(--accent)' },
            ],
          }))}
        />
      </Card>

      <Card title="Loan readiness" action={<button className="link" onClick={() => go('credit')}>Details →</button>}>
        <p className="big">{php(credit.recommendedLoan)}</p>
        <p className="muted">Estimated amount you could borrow and repay comfortably over 12 months.</p>
        <p className="muted">Active loans: {activeLoans.length}</p>
        <button className="btn" onClick={() => go('loans')}>Apply for a loan</button>
      </Card>

      <Card title="Disaster fund" action={<button className="link" onClick={() => go('fund')}>Details →</button>}>
        <p className="big">{php(fundTotal)}</p>
        <Progress value={fundTarget ? fundTotal / fundTarget : 0} tone={fundTotal >= fundTarget ? 'good' : 'warn'} />
        <p className="muted">Target: {php(fundTarget)} ({state.fund.monthsTarget} months of expenses)</p>
      </Card>

      <Card title="Savings goals" action={<button className="link" onClick={() => go('remit')}>Details →</button>}>
        {state.goals.length === 0 && <Empty>No goals yet.</Empty>}
        {state.goals.slice(0, 3).map((g) => (
          <div key={g.id} className="goal-row">
            <div className="row-between"><span>{g.name}</span><small>{php(g.saved)} / {php(g.target)}</small></div>
            <Progress value={g.saved / g.target} />
          </div>
        ))}
      </Card>

      <Card title="Recent security activity" action={<button className="link" onClick={() => go('security')}>All →</button>}>
        {state.alerts.length === 0 && <Empty>No alerts.</Empty>}
        <ul className="list">
          {state.alerts.slice(0, 4).map((a) => (
            <li key={a.id}>
              <Badge kind={a.severity} /> <b>{a.title}</b>
              <small className="muted"> · {timeAgo(a.time)}</small>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
