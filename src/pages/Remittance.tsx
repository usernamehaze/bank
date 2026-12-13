import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '../lib/store';
import { mean } from '../lib/finance';
import { monthKey, monthLabel, php, today, uid, cur } from '../lib/format';
import { BarChart, Card, Empty, Field, Progress, Stat } from '../components/ui';

const SPLIT_KEYS = [
  { key: 'needs', label: 'Household needs', color: 'var(--gold)' },
  { key: 'savings', label: 'Savings goals', color: 'var(--ink)' },
  { key: 'emergency', label: 'Emergency fund', color: 'color-mix(in srgb, var(--gold) 45%, var(--card))' },
  { key: 'business', label: 'Business / puhunan', color: 'var(--accent)' },
] as const;
type SplitKey = (typeof SPLIT_KEYS)[number]['key'];

export default function Remittance() {
  const { state, update } = useStore();
  const [r, setR] = useState({ date: today(), sender: state.remittances[0]?.sender ?? '', amount: '', channel: 'Bank transfer' });
  const [split, setSplit] = useState<Record<SplitKey, number>>({ needs: 50, savings: 20, emergency: 15, business: 15 });
  const [goal, setGoal] = useState({ name: '', target: '' });
  const [contrib, setContrib] = useState<Record<string, string>>({});

  const byMonth = useMemo(() => {
    const m = new Map<string, number>();
    state.remittances.forEach((x) => m.set(monthKey(x.date), (m.get(monthKey(x.date)) ?? 0) + x.amount));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [state.remittances]);
  const avg = mean(byMonth.map(([, v]) => v));
  const total = state.remittances.reduce((a, x) => a + x.amount, 0);
  const splitTotal = Object.values(split).reduce((a, b) => a + b, 0);

  const addRemit = (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(r.amount);
    if (!amount || !r.sender.trim()) return;
    update((s) => ({ ...s, remittances: [...s.remittances, { id: uid(), date: r.date, sender: r.sender.trim(), amount, channel: r.channel }] }));
    setR({ ...r, amount: '' });
  };

  const addGoal = (e: FormEvent) => {
    e.preventDefault();
    const target = Number(goal.target);
    if (!goal.name.trim() || !target) return;
    update((s) => ({ ...s, goals: [...s.goals, { id: uid(), name: goal.name.trim(), target, saved: 0 }] }));
    setGoal({ name: '', target: '' });
  };

  const contribute = (id: string) => {
    const amt = Number(contrib[id]);
    if (!amt) return;
    update((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? { ...g, saved: Math.max(0, g.saved + amt) } : g)) }));
    setContrib({ ...contrib, [id]: '' });
  };

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Total received" value={php(total)} sub={`${state.remittances.length} remittances`} />
        <Stat label="Average per month" value={php(avg)} />
        <Stat label="Last received" value={state.remittances.length ? php([...state.remittances].sort((a, b) => b.date.localeCompare(a.date))[0].amount) : '—'} />
        <Stat label="Saved in goals" value={php(state.goals.reduce((a, g) => a + g.saved, 0))} tone="good" />
      </div>

      <Card title="Remittances received" className="span-2">
        {byMonth.length ? (
          <BarChart format={php} data={byMonth.map(([m, v]) => ({ label: monthLabel(m), values: [{ name: 'Received', value: v, color: 'var(--gold)' }] }))} />
        ) : <Empty>No remittances yet.</Empty>}
      </Card>

      <Card title="Log a remittance">
        <form className="form" onSubmit={addRemit}>
          <Field label="From"><input value={r.sender} onChange={(e) => setR({ ...r, sender: e.target.value })} placeholder="e.g. Carlo (Dubai)" required /></Field>
          <div className="row">
            <Field label={`Amount (${cur()})`}><input type="number" min="1" value={r.amount} onChange={(e) => setR({ ...r, amount: e.target.value })} required /></Field>
            <Field label="Date"><input type="date" value={r.date} onChange={(e) => setR({ ...r, date: e.target.value })} /></Field>
          </div>
          <Field label="Channel">
            <select value={r.channel} onChange={(e) => setR({ ...r, channel: e.target.value })}>
              {['Bank transfer', 'E-wallet', 'Remittance center', 'Other'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <button className="btn">Add</button>
        </form>
        <p className="note"><AlertTriangle size={15} className="ico" aria-hidden /> Never share your remittance pick-up / reference code with anyone who calls or texts you — scammers use it to claim your money first.</p>
      </Card>

      <Card title="Budget plan for each padala">
        <p className="muted">Based on your average of {php(avg)}/month. Adjust the sliders:</p>
        {SPLIT_KEYS.map((k) => (
          <div key={k.key} className="split-row">
            <div className="row-between"><span><i className="dot" style={{ background: k.color }} />{k.label}</span><b>{split[k.key]}% · {php((avg * split[k.key]) / 100)}</b></div>
            <input type="range" min="0" max="100" value={split[k.key]} onChange={(e) => setSplit({ ...split, [k.key]: Number(e.target.value) })} />
          </div>
        ))}
        <div className="stack-bar">
          {SPLIT_KEYS.map((k) => <i key={k.key} style={{ width: `${(split[k.key] / Math.max(splitTotal, 1)) * 100}%`, background: k.color }} />)}
        </div>
        {splitTotal !== 100 && <p className="note warn">Your plan adds up to {splitTotal}%. Adjust it to make 100%.</p>}
      </Card>

      <Card title="Savings goals" className="span-2">
        {state.goals.length === 0 && <Empty>No goals yet — add one below.</Empty>}
        <div className="goals">
          {state.goals.map((g) => {
            const left = Math.max(0, g.target - g.saved);
            const monthly = (avg * split.savings) / 100 / Math.max(state.goals.length, 1);
            return (
              <div key={g.id} className="goal">
                <div className="row-between"><b>{g.name}</b><button className="link danger" onClick={() => update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== g.id) }))} aria-label="Delete goal">✕</button></div>
                <Progress value={g.saved / g.target} tone={g.saved >= g.target ? 'good' : undefined} />
                <small className="muted">{php(g.saved)} of {php(g.target)} · {left === 0 ? 'Reached!' : monthly > 0 ? `~${Math.ceil(left / monthly)} months to go` : ''}</small>
                <div className="row">
                  <input type="number" placeholder={`${cur()} amount`} value={contrib[g.id] ?? ''} onChange={(e) => setContrib({ ...contrib, [g.id]: e.target.value })} />
                  <button className="btn ghost" onClick={() => contribute(g.id)}>Add</button>
                </div>
              </div>
            );
          })}
        </div>
        <form className="row" onSubmit={addGoal}>
          <input placeholder="New goal (e.g. Tuition)" value={goal.name} onChange={(e) => setGoal({ ...goal, name: e.target.value })} />
          <input type="number" placeholder={`Target ${cur()}`} value={goal.target} onChange={(e) => setGoal({ ...goal, target: e.target.value })} />
          <button className="btn">Add goal</button>
        </form>
      </Card>
    </div>
  );
}
