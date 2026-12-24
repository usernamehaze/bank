import { cloneElement, isValidElement, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { expectedCash } from '../lib/books';
import { BackupReminder } from '../components/Backup';
import { BooksCheckCard } from '../components/BooksCheck';
import {
  AlertTriangle, ArrowDownRight, Plus, ArrowUpRight, ChevronRight, Filter, FilePlus2, HandCoins, Landmark, LayoutGrid, Receipt, ScanLine, ShieldAlert, Search, ShieldCheck, ShoppingCart,
  Send, SlidersHorizontal, Truck, Upload, Wallet, X,
} from 'lucide-react';
import { openReceiptCamera } from '../lib/pendingScan';
import { isVerified } from '../lib/verify';
import { useStore } from '../lib/store';
import { monthlySummaries } from '../lib/finance';
import { scoreBusiness } from '../lib/creditScore';
import { monthLabel, php, today } from '../lib/format';
import { go } from '../lib/nav';
import { Badge, BarChart, Card, CountUp, Donut, Empty, Progress } from '../components/ui';
import { aging, daysBetween, invoiceBalance, invoiceStatus } from '../lib/invoices';
import { lowStock } from '../lib/inventory';
import { ongoingTasks, payablesSummary } from '../lib/accounting';
import { useFilingSchedule } from './Filing';
import { budgetStatus } from '../lib/budgets';
import { recentActivity, type ActivityKind } from '../lib/activity';
import { CashFlowChart } from '../components/CashFlowChart';
import { FlipList } from '../components/motion';
import { CardWallet } from '../components/CardWallet';

const WIDGETS = [
  ['bank', 'Bank accounts'], ['pnl', 'Profit & loss'], ['expenses', 'Expenses'], ['cashflow', 'Cash flow'],
  ['sales', 'Sales'], ['invoices', 'Invoices'], ['bills', 'Bills to pay'], ['tax', 'Tax filing'], ['credit', 'Loan readiness'], ['security', 'Security'], ['fund', 'Disaster fund'], ['activity', 'Recent activity'],
] as const;
type WidgetId = (typeof WIDGETS)[number][0];

const ACTIONS = [
  { label: 'Create invoice', icon: FilePlus2, href: '#/invoices' },
  { label: 'Record expense', icon: Receipt, href: '#/books' },
  { label: 'Add bill', icon: Truck, href: '#/bills' },
  { label: 'Ring up a sale', icon: ShoppingCart, href: '#/pos' },
];
const BIG = [
  { label: 'Sale', hint: 'Someone bought', icon: ShoppingCart, href: '#/store?tab=sell' },
  { label: 'Expense', hint: 'I spent money', icon: Receipt, href: '#/books' },
  { label: 'Utang', hint: 'Who owes me', icon: HandCoins, href: '#/store?tab=utang' },
  { label: 'My money', hint: 'Cash, bank, cards', icon: Wallet, href: '#/banking' },
];
const MORE_ACTIONS = [
  { label: 'Import bank statement', icon: Upload, href: '#/banking' },
  { label: 'Scan a receipt', icon: ScanLine, href: '#/books?scan' },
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
  const { state, update, flash } = useStore();
  const [customise, setCustomise] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showAllTodo, setShowAllTodo] = useState(false);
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
  const cashNow = state.accountBalance + expectedCash(state);
  const within = (d: string, from: number, to: number) => { const n = daysBetween(d, t); return n >= from && n < to; };
  const moneyIn = (from: number, to: number) => state.entries.filter((e) => e.type === 'sale' && within(e.date, from, to)).reduce((a, e) => a + e.amount, 0);
  const in30 = moneyIn(0, 30), inPrev30 = moneyIn(30, 60);
  const cashChange = inPrev30 > 0 ? (in30 - inPrev30) / inPrev30 : 0;
  const prevNetSameDays = prev ? state.entries.filter((e) => e.date.startsWith(prev.month) && Number(e.date.slice(8, 10)) <= dayOfMonth).reduce((a, e) => a + (e.type === 'sale' ? e.amount : -e.amount), 0) : 0;
  const profitChange = prevNetSameDays > 0 && cur ? (cur.net - prevNetSameDays) / prevNetSameDays : null;
  const budgets = budgetStatus(state.budgets, state.entries, t);
  const budgetLimit = budgets.reduce((a, b) => a + b.budget.limit, 0);
  const budgetSpent = budgets.reduce((a, b) => a + b.spent, 0);

  // Hide boxes that would only show ₱0. A new store sees a short "start here" card instead of a wall of zeros.
  const hasEntries = state.entries.length > 0;
  const zero: Partial<Record<WidgetId, boolean>> = {
    activity: !hasEntries && state.invoices.length === 0 && state.bills.length === 0,
    bank: state.accountBalance === 0 && expectedCash(state) === 0 && review.length === 0,
    pnl: !cur || (cur.sales === 0 && cur.expenses === 0),
    expenses: expenseCats.length === 0,
    cashflow: !hasEntries,
    sales: !cur?.sales,
    invoices: ar.total === 0 && paid30 === 0,
    bills: ap.unpaid === 0,
    credit: !hasEntries,
    fund: fundTotal === 0,
  };
  const kpiShow = { cash: cashNow !== 0, profit: !!cur?.net, owed: ar.total > 0, budget: budgetLimit > 0 };
  const anyKpi = Object.values(kpiShow).some(Boolean);
  // Last 14 days, oldest first: money in, and money in minus money out, for the small bars on the cards.
  const days14 = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const n = 13 - i;
    const on = state.entries.filter((e) => daysBetween(e.date, t) === n);
    const inn = on.filter((e) => e.type === 'sale').reduce((a, e) => a + e.amount, 0);
    const out = on.filter((e) => e.type === 'expense').reduce((a, e) => a + e.amount, 0);
    return { inn, net: inn - out };
  }), [state.entries, t]);

  const todayIn = state.entries.filter((e) => e.date === t && e.type === 'sale').reduce((a, e) => a + e.amount, 0);
  const todayOut = state.entries.filter((e) => e.date === t && e.type === 'expense').reduce((a, e) => a + e.amount, 0);
  const todayFeed = useMemo(() => { const pos = new Map(state.entries.map((e, i) => [e.id, i])); return recentActivity(state, t).filter((a) => a.date === t).sort((a, b) => (pos.get(b.id) ?? -1) - (pos.get(a.id) ?? -1)); }, [state, t]);
  const VERB: Record<string, string> = { inv: 'Remind', bills: 'Pay', bank: 'Review', tax: 'File', stock: 'Restock', sec: 'Check', budget: 'See', aging: 'See' };
  const todo = [
    ...(state.account.contact && !isVerified(state.account) ? [{ id: 'verify', label: `Verify your ${/@/.test(state.account.contact) ? 'email' : 'mobile number'}`, detail: 'A quick code keeps your personal details private', href: '#/profile?verify', severity: 'info' as const, verb: 'Verify' }] : []),
    ...ongoing.map((o) => ({ ...o, verb: VERB[o.id] ?? 'Open' })),
    ...(hasEntries && state.ui.cashCount?.date !== t ? [{ id: 'count', label: 'Count your cash', detail: `Cash should be ${fmt(expectedCash(state))} · takes 1 minute`, href: '#/accounts?count=1', severity: 'info' as const, verb: 'Count' }] : []),
  ];

  // Customise works on a draft; on Done, removed cards fold away, the rest slide into place (FLIP), and added cards fly in.
  const [pick, setPick] = useState<Set<WidgetId>>(new Set());
  const openCustomise = () => { setPick(new Set(WIDGETS.map(([id]) => id).filter((id) => show(id)))); setCustomise(true); };
  const togglePick = (id: WidgetId) => setPick((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const widgetsRef = useRef<HTMLDivElement>(null);
  const flip = useRef<{ rects: Map<string, DOMRect>; added: WidgetId[] } | null>(null);
  const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cardEl = (id: string) => widgetsRef.current?.querySelector<HTMLElement>(`[data-w="${id}"]`) ?? null;
  const finishCustomise = () => {
    setCustomise(false);
    const added = WIDGETS.map(([id]) => id).filter((id) => pick.has(id) && !show(id));
    const removed = WIDGETS.map(([id]) => id).filter((id) => !pick.has(id) && show(id));
    if (!added.length && !removed.length) return;
    const commit = () => {
      const rects = new Map<string, DOMRect>();
      widgetsRef.current?.querySelectorAll<HTMLElement>('[data-w]').forEach((el) => rects.set(el.dataset.w!, el.getBoundingClientRect()));
      flip.current = { rects, added };
      update((s) => ({ ...s, ui: { ...s.ui, hiddenWidgets: WIDGETS.map(([id]) => id).filter((id) => !pick.has(id)) } }));
      const waiting = added.filter((id) => zero[id]);
      if (waiting.length) flash(`${waiting.map((id) => WIDGETS.find(([w]) => w === id)![1]).join(', ')} added`, 'It shows up on Home once you have records for it.', 'info');
    };
    const going = removed.map(cardEl).filter((el): el is HTMLElement => !!el);
    if (!going.length || still()) { commit(); return; }
    const anims = going.map((el) => el.animate([{ opacity: 1, transform: 'none', filter: 'none' }, { opacity: 0, transform: 'scale(0.86) translateY(10px)', filter: 'blur(3px)' }], { duration: 300, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }));
    Promise.all(anims.map((a) => a.finished)).then(commit, commit);
  };
  useLayoutEffect(() => {
    const f = flip.current;
    if (!f || !widgetsRef.current) return;
    flip.current = null;
    if (still()) return;
    const ease = 'cubic-bezier(.2,.9,.3,1)';
    let firstNew: HTMLElement | null = null;
    widgetsRef.current.querySelectorAll<HTMLElement>('[data-w]').forEach((el) => {
      const id = el.dataset.w as WidgetId;
      const before = f.rects.get(id);
      const now = el.getBoundingClientRect();
      if (before) {
        const dx = before.left - now.left, dy = before.top - now.top;
        if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 450, easing: ease });
      } else if (f.added.includes(id)) {
        const i = f.added.indexOf(id);
        firstNew ??= el;
        el.classList.add('just-added');
        el.animate([
          { opacity: 0, transform: 'translateY(60px) scale(0.7) rotate(-2deg)', filter: 'blur(4px)' },
          { opacity: 1, transform: 'translateY(-6px) scale(1.03) rotate(0.4deg)', filter: 'none', offset: 0.65 },
          { opacity: 1, transform: 'none' },
        ], { duration: 650, delay: 120 + i * 110, easing: ease, fill: 'backwards' });
        setTimeout(() => el.classList.remove('just-added'), 2200 + i * 110);
      }
    });
    (firstNew as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  const widgets: Record<WidgetId, ReactNode> = {
    activity: <RecentActivity key="activity" fmt={fmt} />,
    bank: (
      <Card title="Bank accounts" key="bank" action={<button className="link" onClick={() => go('banking')}>Go to banking →</button>}>
        <div className="acct-row"><span><b>Bank & e-wallet</b><small className="muted">Balance in Centimo</small></span><b>{A(state.accountBalance)}</b></div>
        <div className="acct-row"><span><b>Cash on hand</b><small className="muted">Cash drawer</small></span><b>{A(expectedCash(state))}</b></div>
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
        <CashFlowChart entries={state.entries} today={t} format={fmt} />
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
        <div className="row-between"><span><small className="muted">Credit score</small><p className="big">{credit.score}</p></span><Badge kind={credit.score >= 670 ? 'good' : 'warning'}>{credit.grade}</Badge></div>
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
          <button className="icon-btn" onClick={openCustomise} aria-label="Customise home" title="Customise home"><SlidersHorizontal size={18} /></button>
        </div>
      </div>

      <div className="today-card">
        <div className="today-top"><span>Today · {new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric' })}</span></div>
        <div className="today-nums">
          <div><small>Money in</small><b className="money in">{A(todayIn)}</b></div>
          <div><small>Money out</small><b className="money out">{A(todayOut)}</b></div>
          <div><small>Profit today</small><b className="money gold">{A(todayIn - todayOut)}</b></div>
        </div>
        {(todayIn || todayOut) ? null : <small className="muted">Nothing recorded today yet. Tap a big button below.</small>}
      </div>

      <div className="big-btns">
        {BIG.map((b, i) => <a key={b.label} className={`big-btn ${i === 0 ? 'first' : ''}`} href={b.href} onClick={b.label === 'My money' ? (e) => { e.preventDefault(); setMoneyOpen(true); } : undefined}><b.icon size={34} strokeWidth={2.2} /><b>{b.label}</b><small>{b.hint}</small></a>)}
      </div>
      <a className="send-cta" href="#/send"><span className="send-cta-icon"><Send size={20} /></span><span><b>Send money</b><small>To a supplier or anyone · checked by the scam guard</small></span><ChevronRight size={18} /></a>

      {todo.length > 0 && (
        <div className="card todo-card">
          <h3>{Math.min(todo.length, 3)} thing{Math.min(todo.length, 3) > 1 ? 's' : ''} to do today</h3>
          <FlipList className="todo-list">
            {(showAllTodo ? todo : todo.slice(0, 3)).map((o) => (
              <li key={o.id} className={o.severity}><i className="todo-dot" aria-label={o.severity === "info" ? "Reminder" : "Needs action"} /><div className="todo-text"><b>{o.label}</b><small className="muted">{o.detail}</small></div><a className="btn sm" href={o.href}>{o.verb}</a></li>
            ))}
          </FlipList>
          {todo.length > 3 && <button className="link" onClick={() => setShowAllTodo((x) => !x)}>{showAllTodo ? 'Show fewer' : `See all ${todo.length}`}</button>}
        </div>
      )}

      <BackupReminder kind="business" href="#/profile?backup" />
      <BooksCheckCard compact />

      {todayFeed.length > 0 && (
        <div className="card today-feed">
          <h3>Today so far</h3>
          <FlipList>
            {todayFeed.slice(0, 5).map((a) => (
              <li key={a.kind + a.id}><a href={a.href}><span><b>{KIND_LABEL[a.kind]} · {a.name}</b><small className="muted">{a.detail}</small></span><b className={`money ${a.kind === 'sale' ? 'in' : a.kind === 'invoice' ? 'gold' : 'out'}`}>{a.kind === 'sale' ? '+' : a.kind === 'invoice' ? '' : '−'}{fmt(Math.abs(a.amount))}</b></a></li>
            ))}
          </FlipList>
        </div>
      )}

      <div className="create-row">
        <span className="muted create-label">More shortcuts</span>
        <div className="chips scroll">
          {ACTIONS.map((a) => <a key={a.label} className="chip" href={a.href} onClick={a.href === '#/books?scan' ? (e) => { e.preventDefault(); openReceiptCamera(); } : undefined}><a.icon size={15} className="ico" /> {a.label}</a>)}
          {showAll && MORE_ACTIONS.map((a) => <a key={a.label} className="chip" href={a.href} onClick={a.href === '#/books?scan' ? (e) => { e.preventDefault(); openReceiptCamera(); } : undefined}><a.icon size={15} className="ico" /> {a.label}</a>)}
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

      {anyKpi && <div className="kpis">
        {kpiShow.cash && <div className="kpi kpi-hero">
          <div className="kpi-top"><span>Total cash</span><Delta value={cashChange} /></div>
          <p className="kpi-val">{A(cashNow)}</p>
          <Spark values={days14.map((d) => d.inn)} label="Money in, last 14 days" />
          <small>Bank, e-wallet and cash drawer · money in vs the 30 days before</small>
          <a className="kpi-foot" href="#/banking">See details <ChevronRight size={15} /></a>
        </div>}
        {kpiShow.profit && <div className="kpi">
          <div className="kpi-top"><span>Profit this month</span>{profitChange != null && <Delta value={profitChange} />}</div>
          <p className="kpi-val">{A(cur?.net ?? 0)}</p>
          <Spark values={days14.map((d) => d.net)} label="Profit each day, last 14 days" />
          <small className="muted">vs the same days last month</small>
          <a className="kpi-foot" href="#/reports">View report <ChevronRight size={15} /></a>
        </div>}
        {kpiShow.owed && <div className="kpi">
          <div className="kpi-top"><span>Owed to you</span>{overdueInv.length > 0 && <em className="kpi-badge warn">{overdueInv.length} overdue</em>}</div>
          <p className="kpi-val">{A(ar.total)}</p>
          <small className="muted">Unpaid invoices and utang</small>
          <a className="kpi-foot" href="#/invoices">Collect payments <ChevronRight size={15} /></a>
        </div>}
        {kpiShow.budget && <div className="kpi">
          <div className="kpi-top"><span>Budget left</span>{budgetLimit > 0 && <em className={`kpi-badge ${budgetSpent > budgetLimit ? 'warn' : ''}`}>{Math.floor((budgetSpent / budgetLimit) * 100)}% used</em>}</div>
          <p className="kpi-val">{A(Math.max(0, budgetLimit - budgetSpent))}</p>
          {budgetLimit > 0 && <div className={`goal-bar ${budgetSpent > budgetLimit ? 'over' : ''}`} role="img" aria-label={`${Math.floor((budgetSpent / budgetLimit) * 100)}% of budget used`}><i style={{ width: `${Math.min(100, (budgetSpent / budgetLimit) * 100)}%` }} /></div>}
          <small className="muted">{budgetLimit ? `of ${fmt(budgetLimit)} this month` : 'No budgets set yet'}</small>
          <a className="kpi-foot" href="#/budgets">{budgetLimit ? 'Analyse spending' : 'Set a budget'} <ChevronRight size={15} /></a>
        </div>}
      </div>}

      <h2 className="glance">Business at a glance</h2>
      <div className="widgets" ref={widgetsRef}>
        {WIDGETS.filter(([id]) => show(id) && !zero[id]).map(([id]) => { const el = widgets[id]; return isValidElement(el) ? cloneElement(el as ReactElement<{ 'data-w'?: string }>, { 'data-w': id }) : el; })}
        <button className="add-card" data-w="add" onClick={openCustomise}><span><Plus size={22} /></span><b>Add a card</b><small className="muted">Choose what shows on Home</small></button>
      </div>

      {moneyOpen && (
        <div className="sheet-backdrop" onClick={() => setMoneyOpen(false)}>
          <div className="sheet money-sheet" role="dialog" aria-modal="true" aria-label="My money" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="row-between"><h3>My money</h3><button className="icon-btn" onClick={() => setMoneyOpen(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="money-total"><small className="muted">All together</small><b className="money">{A(state.accountBalance + expectedCash(state))}</b></div>
            <div className="money-split">
              <div><small className="muted">Bank &amp; e-wallet</small><b>{A(state.accountBalance)}</b></div>
              <div><small className="muted">Cash drawer</small><b>{A(expectedCash(state))}</b></div>
            </div>
            <h4>My cards &amp; accounts</h4>
            {state.account.funding.length ? <CardWallet items={state.account.funding} holder={state.account.name || state.profile.owner} /> : <p className="muted">No bank, card or wallet linked yet.</p>}
            <div className="money-actions">
              <a className="btn" href="#/send"><Send size={16} /> Send money</a>
              <a className="btn ghost" href="#/banking">Bank transactions</a>
              <a className="btn ghost" href="#/profile">+ Link a bank, card or wallet</a>
            </div>
          </div>
        </div>
      )}

      {customise && (
        <div className="sheet-backdrop center-modal" onClick={() => setCustomise(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Customise home" onClick={(e) => e.stopPropagation()}>
            <div className="row-between"><h3>Customise your home page</h3><button className="icon-btn" onClick={() => setCustomise(false)} aria-label="Close"><X size={18} /></button></div>
            <p className="muted">Choose which widgets to show in Business at a glance.</p>
            <div className="widget-picks">
              {WIDGETS.map(([id, label]) => (
                <label key={id} className={`check-row ${pick.has(id) ? 'on' : ''}`}><input type="checkbox" checked={pick.has(id)} onChange={() => togglePick(id)} /> <span>{label}{zero[id] && <small className="muted"> · shows once you have records</small>}</span></label>
              ))}
            </div>
            <button className="btn block" onClick={finishCustomise}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small bar strip like a heartbeat of the shop. Losing days dip below the line in a soft colour. */
function Spark({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values.map(Math.abs));
  return (
    <div className="spark" role="img" aria-label={label}>
      {values.map((v, i) => <i key={i} className={`${v < 0 ? 'neg' : ''} ${i === values.length - 1 ? 'now' : ''}`} style={{ height: `${Math.max(6, (Math.abs(v) / max) * 100)}%`, ['--d' as string]: `${i * 35}ms` }} />)}
    </div>
  );
}

function Delta({ value }: { value: number }) {
  if (!isFinite(value)) return null;
  const up = value >= 0;
  return <em className={`kpi-badge ${up ? 'up' : 'down'}`}>{up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(value * 100).toFixed(1)}%</em>;
}

const KINDS: { id: 'all' | ActivityKind; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'sale', label: 'Sales' }, { id: 'expense', label: 'Expenses' }, { id: 'bill', label: 'Bills' }, { id: 'invoice', label: 'Invoices' },
];
const KIND_LABEL: Record<ActivityKind, string> = { sale: 'Sale', expense: 'Expense', bill: 'Bill', invoice: 'Invoice' };

function RecentActivity({ fmt, 'data-w': dataW }: { fmt: (n: number) => string; 'data-w'?: string }) {
  const { state } = useStore();
  const t = today();
  const all = useMemo(() => recentActivity(state, t), [state, t]);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | ActivityKind>('all');
  const [status, setStatus] = useState<'all' | 'Completed' | 'Pending' | 'Overdue'>('all');
  const [limit, setLimit] = useState(8);
  const ql = q.trim().toLowerCase();
  const rows = all.filter((a) => (kind === 'all' || a.kind === kind) && (status === 'all' || a.status === status) && (!ql || `${a.name} ${a.detail}`.toLowerCase().includes(ql)));
  return (
    <Card title="Recent activity" key="activity" className="full" data-w={dataW}>
      <div className="act-tools">
        <label className="act-search"><Search size={15} /><input value={q} onChange={(e) => { setQ(e.target.value); setLimit(8); }} placeholder="Search activity" aria-label="Search activity" /></label>
        <div className="chips scroll">{KINDS.map((k) => <button key={k.id} className={`chip ${kind === k.id ? 'on' : ''}`} onClick={() => { setKind(k.id); setLimit(8); }}>{k.label}</button>)}</div>
        <label className="act-status"><Filter size={14} />
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
            <option value="all">Any status</option><option>Completed</option><option>Pending</option><option>Overdue</option>
          </select>
        </label>
      </div>
      {rows.length === 0 ? <Empty>No activity matches.</Empty> : (
        <div className="table-wrap">
          <table className="act-table">
            <thead><tr><th>Date</th><th>Activity</th><th className="hide-sm">Type</th><th className="num">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {rows.slice(0, limit).map((a, i) => (
                <tr key={a.kind + a.id} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }} onClick={() => { window.location.hash = a.href.slice(1); }}>
                  <td className="nowrap muted">{a.date.slice(5)}</td>
                  <td><b>{a.name}</b><small className="muted">{a.detail}</small></td>
                  <td className="hide-sm">{KIND_LABEL[a.kind]}</td>
                  <td className={`num nowrap ${a.amount >= 0 ? 'in' : ''}`}>{a.amount >= 0 ? '+' : '−'}{fmt(Math.abs(a.amount))}</td>
                  <td><span className={`status ${a.status.toLowerCase()}`}>{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > limit && <button className="btn ghost sm" onClick={() => setLimit((l) => l + 10)}>Show more ({rows.length - limit})</button>}
    </Card>
  );
}
