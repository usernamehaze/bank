import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle, ChevronRight, Eye, EyeOff, FilePlus2, HandCoins, Landmark, LayoutGrid, Receipt, ScanLine, ShieldAlert, ShieldCheck, ShoppingCart,
  SlidersHorizontal, Truck, Upload, Wallet, X,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { monthlySummaries } from '../lib/finance';
import { scoreBusiness } from '../lib/creditScore';
import { monthLabel, php, today } from '../lib/format';
import { go } from '../lib/nav';
import { AllCaughtUp, Badge, BarChart, Card, CountUp, Donut, Empty, Progress } from '../components/ui';
import { aging, daysBetween, invoiceBalance, invoiceStatus } from '../lib/invoices';
import { lowStock } from '../lib/inventory';
import { ongoingTasks, payablesSummary } from '../lib/accounting';
import { useFilingSchedule } from './Filing';

const WIDGETS = [
  ['attention', 'Needs attention'], ['bank', 'Bank accounts'], ['pnl', 'Profit & loss'], ['expenses', 'Expenses'], ['cashflow', 'Cash flow'],
  ['sales', 'Sales'], ['invoices', 'Invoices'], ['bills', 'Bills to pay'], ['tax', 'Tax filing'], ['credit', 'Loan readiness'], ['security', 'Security'], ['fund', 'Disaster fund'],
] as const;
type WidgetId = (typeof WIDGETS)[number][0];

const ACTIONS = [
  { label: 'Create invoice', icon: FilePlus2, href: '#/invoices' },
  { label: 'Record expense', icon: Receipt, href: '#/books' },
  { label: 'Add bill', icon: Truck, href: '#/bills' },
  { label: 'Ring up a sale', icon: ShoppingCart, href: '#/pos' },
];
const MORE_ACTIONS = [
  { label: 'Import bank statement', icon: Upload, href: '#/banking' },
  { label: 'Scan a receipt', icon: ScanLine, href: '#/books' },
  { label: 'Receive payment', icon: Wallet, href: '#/invoices' },
  { label: 'Pay a bill', icon: HandCoins, href: '#/bills' },
  { label: 'File a tax return', icon: Landmark, href: '#/filing' },
  { label: 'Check a suspicious link', icon: ShieldCheck, href: '#/security' },
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function Dashboard() {
  const { state, update } = useStore();
  const [customise, setCustomise] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const t = today();
  const privacy = state.ui.privacy;
  const A = (n: number) => (privacy ? <span className="masked" aria-label="Hidden">••••</span> : <CountUp value={n} format={php} />);
  const fmt = (n: number) => (privacy ? '••••' : php(n));
  const hidden = new Set(state.ui.hiddenWidgets);
  const show = (id: WidgetId) => !hidden.has(id);

  const months = useMemo(() => monthlySummaries(state.entries), [state.entries]);
  const credit = useMemo(() => scoreBusiness(state.profile, state.entries), [state.profile, state.entries]);
  const cur = months[months.length - 1];
  const prev = months[months.length - 2];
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
  const ar = aging(state.invoices, t);
  const overdueInv = state.invoices.filter((i) => invoiceStatus(i, t) === 'overdue');
  const paid30 = state.invoices.flatMap((i) => i.payments).filter((p) => daysBetween(p.date, t) <= 30).reduce((a, p) => a + p.amount, 0);
  const ap = payablesSummary(state.bills, t);
  const low = lowStock(state.products);
  const filing = useFilingSchedule();
  const toFile = filing.rows.filter((r) => ['overdue', 'due-soon', 'ready'].includes(r.status));
  const overdueReturns = toFile.filter((r) => r.status === 'overdue').length;
  const nextRet = filing.rows.find((r) => r.status === 'upcoming');
  const ongoing = ongoingTasks(state, t, toFile.length, overdueReturns);
  const review = state.bankFeed.filter((x) => x.status === 'review');

  const expenseCats = useMemo(() => {
    const m = new Map<string, number>();
    state.entries.filter((e) => e.type === 'expense' && cur && e.date.startsWith(cur.month)).forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
    const sorted = [...m.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5).map(([label, value]) => ({ label, value }));
    const rest = sorted.slice(5).reduce((a, [, v]) => a + v, 0);
    return rest ? [...top, { label: 'Everything else', value: rest }] : top;
  }, [state.entries, cur]);
  const cashNow = state.accountBalance + state.profile.cashOnHand;

  const toggleWidget = (id: WidgetId) => update((s) => ({ ...s, ui: { ...s.ui, hiddenWidgets: s.ui.hiddenWidgets.includes(id) ? s.ui.hiddenWidgets.filter((x) => x !== id) : [...s.ui.hiddenWidgets, id] } }));

  const widgets: Record<WidgetId, ReactNode> = {
    attention: (
      <Card title="Needs attention" key="attention">
        {ongoing.length === 0 ? <AllCaughtUp /> : (
          <ul className="attn">
            {ongoing.slice(0, 5).map((o) => (
              <li key={o.id}><a href={o.href}><Badge kind={o.severity} /><span><b>{o.label}</b><small className="muted">{o.detail}</small></span><ChevronRight size={15} /></a></li>
            ))}
          </ul>
        )}
      </Card>
    ),
    bank: (
      <Card title="Bank accounts" key="bank" action={<button className="link" onClick={() => go('banking')}>Go to banking →</button>}>
        <div className="acct-row"><span><b>Bank & e-wallet</b><small className="muted">Balance in Centimo</small></span><b>{A(state.accountBalance)}</b></div>
        <div className="acct-row"><span><b>Cash on hand</b><small className="muted">Cash drawer</small></span><b>{A(state.profile.cashOnHand)}</b></div>
        <button className="acct-review" onClick={() => go('banking')}>
          {review.length ? <><b>{review.length} transaction(s)</b> to review</> : 'All bank transactions reviewed'} <ChevronRight size={15} />
        </button>
      </Card>
    ),
    pnl: (
      <Card title="Profit & loss" key="pnl" action={<button className="link" onClick={() => go('reports')}>Report →</button>}>
        <small className="muted">This month</small>
        <p className="big">{A(cur?.net ?? 0)}</p>
        <small className="muted">Net profit · {prevSameDays ? `${change >= 0 ? 'up' : 'down'} ${Math.abs(change * 100).toFixed(0)}% in sales vs same days last month` : 'first month'}</small>
        <div className="pnl-bars">
          <div><span>Income</span><b>{A(cur?.sales ?? 0)}</b><i style={{ width: '100%' }} /></div>
          <div><span>Expenses</span><b>{A(cur?.expenses ?? 0)}</b><i className="exp" style={{ width: `${cur?.sales ? Math.min(100, (cur.expenses / cur.sales) * 100) : 0}%` }} /></div>
        </div>
      </Card>
    ),
    expenses: (
      <Card title="Expenses" key="expenses" action={<button className="link" onClick={() => go('books')}>Details →</button>}>
        <small className="muted">This month by category</small>
        {expenseCats.length ? <Donut data={expenseCats} format={fmt} size={130} /> : <Empty>No expenses yet this month.</Empty>}
      </Card>
    ),
    cashflow: (
      <Card title="Cash flow" key="cashflow" className="wide" action={<button className="link" onClick={() => go('reports')}>Report →</button>}>
        <div className="row-between"><span><small className="muted">Cash right now</small><p className="big">{A(cashNow)}</p></span></div>
        <BarChart height={150} format={fmt} data={months.map((m) => ({ label: monthLabel(m.month), values: [{ name: 'Money in', value: m.sales, color: 'var(--gold)' }, { name: 'Money out', value: m.expenses, color: 'var(--accent)' }] }))} />
      </Card>
    ),
    sales: (
      <Card title="Sales" key="sales" action={<button className="link" onClick={() => go('pos')}>Sell →</button>}>
        <small className="muted">This month</small>
        <p className="big">{A(cur?.sales ?? 0)}</p>
        <BarChart height={110} format={fmt} data={months.map((m) => ({ label: monthLabel(m.month).slice(0, 3), values: [{ name: 'Sales', value: m.sales, color: 'var(--gold)' }] }))} />
      </Card>
    ),
    invoices: (
      <Card title="Invoices" key="invoices" action={<button className="link" onClick={() => go('invoices')}>Open →</button>}>
        <div className="three">
          <div><small className="muted">Unpaid</small><b>{A(ar.total)}</b></div>
          <div><small className="muted">Overdue</small><b className={overdueInv.length ? 'neg' : ''}>{A(overdueInv.reduce((a, i) => a + invoiceBalance(i), 0))}</b></div>
          <div><small className="muted">Paid, 30 days</small><b>{A(paid30)}</b></div>
        </div>
        <Progress value={ar.total ? (ar.total - ar.d1_30 - ar.d31_60 - ar.d60plus) / ar.total : 1} />
        <small className="muted">{overdueInv.length ? `${overdueInv.length} overdue invoice(s)` : 'Nothing overdue'}</small>
      </Card>
    ),
    bills: (
      <Card title="Bills to pay" key="bills" action={<button className="link" onClick={() => go('bills')}>Open →</button>}>
        <div className="three">
          <div><small className="muted">Unpaid</small><b>{A(ap.unpaid)}</b></div>
          <div><small className="muted">Overdue</small><b className={ap.overdueCount ? 'neg' : ''}>{A(ap.overdue)}</b></div>
          <div><small className="muted">Due in 7 days</small><b>{A(ap.dueSoon)}</b></div>
        </div>
        <button className="btn ghost sm" onClick={() => go('bills')}>Pay bills</button>
      </Card>
    ),
    tax: (
      <Card title="Tax filing" key="tax" action={<button className="link" onClick={() => go('filing')}>Filing Center →</button>}>
        {toFile.length ? (
          <>
            <p className="big">{toFile.length} return{toFile.length > 1 ? 's' : ''} to file</p>
            <small className={overdueReturns ? 'neg' : 'muted'}>{overdueReturns ? `${overdueReturns} overdue · prepared for you` : `${toFile[0].ret.form} prepared for you`}</small>
          </>
        ) : (
          <>
            <p className="big">{nextRet ? nextRet.ret.form : 'All filed'}</p>
            <small className="muted">{nextRet ? `Due ${nextRet.ret.dueDate} · in ${daysBetween(t, nextRet.ret.dueDate)} days` : ''}</small>
          </>
        )}
      </Card>
    ),
    credit: (
      <Card title="Loan readiness" key="credit" action={<button className="link" onClick={() => go('credit')}>Details →</button>}>
        <div className="row-between"><span><small className="muted">Credit score</small><p className="big"><CountUp value={credit.score} format={(n) => String(Math.round(n))} /></p></span><Badge kind={credit.score >= 670 ? 'good' : 'warning'}>{credit.grade}</Badge></div>
        <small className="muted">You could borrow about <b>{fmt(credit.recommendedLoan)}</b> and repay it comfortably over 12 months.</small>
        <button className="btn ghost sm" onClick={() => go('loans')}>Apply for a loan</button>
      </Card>
    ),
    security: (
      <Card title="Security" key="security" action={<button className="link" onClick={() => go('security')}>All →</button>}>
        <div className="row-between"><span className="sec-state">{criticals ? <ShieldAlert size={22} /> : <ShieldCheck size={22} />} <b>{criticals ? `${criticals} critical` : unread.length ? `${unread.length} to review` : 'Protected'}</b></span></div>
        <ul className="list">{state.alerts.slice(0, 3).map((a) => <li key={a.id}><Badge kind={a.severity} /> {a.title}</li>)}</ul>
      </Card>
    ),
    fund: (
      <Card title="Disaster fund" key="fund" action={<button className="link" onClick={() => go('fund')}>Details →</button>}>
        <p className="big">{A(fundTotal)}</p>
        <Progress value={fundTarget ? fundTotal / fundTarget : 0} />
        <small className="muted">Goal: {fmt(fundTarget)} ({state.fund.monthsTarget} months of expenses){low.length ? ` · ${low.length} item(s) low on stock` : ''}</small>
      </Card>
    ),
  };

  return (
    <div className={`home ${privacy ? 'privacy' : ''}`}>
      <div className="home-head">
        <div>
          <h1>{greeting()}, {state.profile.owner.split(' ')[0] || 'there'}!</h1>
          <small className="muted">{state.profile.businessName}{state.profile.location ? ` · ${state.profile.location}` : ''}</small>
        </div>
        <div className="row">
          <button className="btn ghost sm" onClick={() => setCustomise(true)}><SlidersHorizontal size={15} /> Customise</button>
          <button className={`btn ghost sm ${privacy ? 'on' : ''}`} onClick={() => update((s) => ({ ...s, ui: { ...s.ui, privacy: !s.ui.privacy } }))} aria-pressed={privacy}>
            {privacy ? <EyeOff size={15} /> : <Eye size={15} />} Privacy
          </button>
        </div>
      </div>

      <div className="create-row">
        <span className="muted create-label">Create actions</span>
        <div className="chips scroll">
          {ACTIONS.map((a) => <a key={a.label} className="chip" href={a.href}><a.icon size={15} className="ico" /> {a.label}</a>)}
          {showAll && MORE_ACTIONS.map((a) => <a key={a.label} className="chip" href={a.href}><a.icon size={15} className="ico" /> {a.label}</a>)}
          <button className="chip" onClick={() => setShowAll((x) => !x)}><LayoutGrid size={15} className="ico" /> {showAll ? 'Show less' : 'Show all'}</button>
        </div>
      </div>

      {unread.length > 0 && (
        <div className={`banner compact ${criticals ? 'banner-bad' : 'banner-warn'}`}>
          <span className="banner-icon">{criticals ? <ShieldAlert size={22} /> : <AlertTriangle size={22} />}</span>
          <div>
            <b>{criticals ? `${criticals} critical security alert${criticals > 1 ? 's' : ''} need your attention` : `${unread.length} security alert${unread.length > 1 ? 's' : ''} to review`}</b>
            <p>Banks and e-wallets will never ask for your OTP, PIN or password through text, call or chat.</p>
          </div>
          <button className="btn sm" onClick={() => go('security')}>Open Security Center</button>
        </div>
      )}

      <h2 className="glance">Business at a glance</h2>
      <div className="widgets">
        {WIDGETS.filter(([id]) => show(id)).map(([id]) => widgets[id])}
        {WIDGETS.every(([id]) => !show(id)) && <Empty>All widgets are hidden. Use Customise to bring them back.</Empty>}
      </div>

      {customise && (
        <div className="sheet-backdrop center-modal" onClick={() => setCustomise(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Customise home" onClick={(e) => e.stopPropagation()}>
            <div className="row-between"><h3>Customise your home page</h3><button className="icon-btn" onClick={() => setCustomise(false)} aria-label="Close"><X size={18} /></button></div>
            <p className="muted">Choose which widgets to show in Business at a glance.</p>
            <div className="widget-picks">
              {WIDGETS.map(([id, label]) => (
                <label key={id} className="check-row"><input type="checkbox" checked={show(id)} onChange={() => toggleWidget(id)} /> {label}</label>
              ))}
            </div>
            <button className="btn block" onClick={() => setCustomise(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
