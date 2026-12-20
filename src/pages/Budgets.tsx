import { useMemo, useState } from 'react';
import { AlertTriangle, Lightbulb, PiggyBank, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { useStore } from '../lib/store';
import { budgetStatus, spendingInsights } from '../lib/budgets';
import { EXPENSE_CATS } from '../lib/categories';
import { php, today, uid } from '../lib/format';
import { Card, CountUp, Empty, Field, Progress, Stat } from '../components/ui';

export default function Budgets() {
  const { state, update, flash } = useStore();
  const t = today();
  const status = useMemo(() => budgetStatus(state.budgets, state.entries, t), [state.budgets, state.entries, t]);
  const { insights, daily, projected, byCategory } = useMemo(() => spendingInsights(state.entries, t, php), [state.entries, t]);
  const free = EXPENSE_CATS.filter((c) => !state.budgets.some((b) => b.category === c));
  const [category, setCategory] = useState(free[0] ?? EXPENSE_CATS[0]);
  const [limit, setLimit] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');

  const totalLimit = state.budgets.reduce((a, b) => a + b.limit, 0);
  const totalSpent = status.reduce((a, s) => a + s.spent, 0);
  const alerts = status.filter((s) => s.state !== 'ok');
  const daysLeft = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0).getDate() - Number(t.slice(8, 10)) + 1;
  const maxCat = Math.max(1, ...byCategory.map((c) => Math.max(c.now, c.before)));

  const add = () => {
    const n = Number(limit);
    if (!n || n <= 0) return;
    if (state.budgets.some((b) => b.category === category)) { flash('Already budgeted', `${category} already has a budget. Edit it below.`, 'warning'); return; }
    update((s) => ({ ...s, budgets: [...s.budgets, { id: uid(), category, limit: n }] }));
    flash('Budget added', `${category}: ${php(n)} a month.`);
    setLimit('');
    setCategory(free.filter((c) => c !== category)[0] ?? EXPENSE_CATS[0]);
  };
  const save = (id: string) => {
    const n = Number(editVal);
    if (n > 0) update((s) => ({ ...s, budgets: s.budgets.map((b) => (b.id === id ? { ...b, limit: n } : b)) }));
    setEditing(null);
  };

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Spent this month" value={<CountUp value={totalSpent} format={php} />} sub={`of ${php(totalLimit)} budgeted`} />
        <Stat label="Left to spend" value={<CountUp value={Math.max(0, totalLimit - totalSpent)} format={php} />} sub={`${daysLeft} days left · ${php(Math.max(0, totalLimit - totalSpent) / daysLeft)}/day`} tone={totalSpent > totalLimit ? 'bad' : 'good'} />
        <Stat label="Daily average" value={php(daily)} sub="all expenses" />
        <Stat label="Projected month end" value={php(projected)} tone={projected > totalLimit && totalLimit > 0 ? 'warn' : undefined} sub={totalLimit ? (projected > totalLimit ? `${php(projected - totalLimit)} over budget` : 'within budget') : undefined} />
      </div>

      {alerts.length > 0 && (
        <div className="budget-alerts span-2" role="status">
          {alerts.map((a) => (
            <div key={a.budget.id} className={`budget-alert ${a.state}`}>
              <AlertTriangle size={18} />
              <span><b>{a.state === 'over' ? `${a.budget.category} is over budget` : `${a.budget.category} is at ${Math.floor(a.pct * 100)}%`}</b>
                <small>{a.state === 'over' ? `${php(-a.left)} more than your ${php(a.budget.limit)} limit.` : `${php(a.left)} left for the rest of the month.`}</small></span>
            </div>
          ))}
        </div>
      )}

      <Card title={<><PiggyBank size={18} /> Monthly budgets</>} className="span-2">
        {status.length === 0 ? <Empty>No budgets yet. Add one below to get alerts before you overspend.</Empty> : (
          <ul className="budget-list">
            {status.map((s, i) => (
              <li key={s.budget.id} style={{ animationDelay: `${i * 50}ms` }}>
                <div className="row-between">
                  <b>{s.budget.category}</b>
                  {editing === s.budget.id ? (
                    <span className="budget-edit">
                      <input type="number" min={1} value={editVal} onChange={(e) => setEditVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save(s.budget.id)} autoFocus aria-label={`Monthly limit for ${s.budget.category}`} />
                      <button className="btn sm" onClick={() => save(s.budget.id)}>Save</button>
                    </span>
                  ) : (
                    <span className="budget-nums"><b className="money">{php(s.spent)}</b> <small className="muted">of {php(s.budget.limit)}</small>
                      <button className="link" onClick={() => { setEditing(s.budget.id); setEditVal(String(s.budget.limit)); }}>Edit</button>
                      <button className="icon-btn sm" onClick={() => update((st) => ({ ...st, budgets: st.budgets.filter((b) => b.id !== s.budget.id) }))} aria-label={`Delete ${s.budget.category} budget`}><Trash2 size={14} /></button>
                    </span>
                  )}
                </div>
                <Progress value={Math.min(1, s.pct)} tone={s.state === 'over' ? 'bad' : s.state === 'near' ? 'warn' : 'good'} />
                <small className={s.state === 'ok' ? 'muted' : 'req'}>{s.state === 'over' ? `Over by ${php(-s.left)}` : `${php(s.left)} left · ${Math.floor(s.pct * 100)}% used`}</small>
              </li>
            ))}
          </ul>
        )}
        <div className="budget-add">
          <Field label="Category">
            <select value={category} onChange={(e) => setCategory(e.target.value)}>{EXPENSE_CATS.map((c) => <option key={c} disabled={state.budgets.some((b) => b.category === c)}>{c}</option>)}</select>
          </Field>
          <Field label="Monthly limit"><input type="number" min={1} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 2000" onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <button className="btn" onClick={add} disabled={!Number(limit)}><Plus size={16} /> Add budget</button>
        </div>
      </Card>

      <Card title={<><Lightbulb size={18} /> Spending insights</>}>
        {insights.length === 0 ? <Empty>Record a few expenses and insights will show up here.</Empty> : (
          <ul className="insights">
            {insights.map((x) => (
              <li key={x.id} className={x.tone}>
                <span className="ins-icon">{x.tone === 'warn' ? <TrendingUp size={17} /> : x.tone === 'good' ? <TrendingDown size={17} /> : <Lightbulb size={17} />}</span>
                <span><b>{x.title}</b><small className="muted">{x.detail}</small></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="This month vs last month">
        <p className="muted small">Up to the same day, so the comparison is fair.</p>
        <ul className="compare">
          {byCategory.slice(0, 7).map((c, i) => (
            <li key={c.category}>
              <span className="cmp-label">{c.category}</span>
              <span className="cmp-bars">
                <i className="now" style={{ width: `${(c.now / maxCat) * 100}%`, animationDelay: `${i * 60}ms` }} />
                <i className="before" style={{ width: `${(c.before / maxCat) * 100}%`, animationDelay: `${i * 60 + 30}ms` }} />
              </span>
              <span className="cmp-val">{php(c.now)}</span>
            </li>
          ))}
        </ul>
        <div className="legend"><span><i className="now" /> This month</span><span><i className="before" /> Last month</span></div>
      </Card>
    </div>
  );
}
