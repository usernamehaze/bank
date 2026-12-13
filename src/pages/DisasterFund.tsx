import { useMemo, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { monthlySummaries, mean } from '../lib/finance';
import { php, today, uid, cur } from '../lib/format';
import { Badge, Card, Empty, Field, Progress, Stat } from '../components/ui';
import type { Claim } from '../lib/types';

const CHECKLIST = [
  { id: 'go-bag', label: 'Go-bag ready (water, food, flashlight, meds, powerbank)' },
  { id: 'docs-waterproof', label: 'IDs, permits & land titles in a waterproof bag' },
  { id: 'stock-elevated', label: 'Store inventory raised off the floor / flood-safe spot' },
  { id: 'insurance', label: 'Business or microinsurance policy active' },
  { id: 'contacts', label: 'Emergency contacts & barangay hotline saved' },
  { id: 'backup-records', label: 'Business records backed up (exported CSV / cloud)' },
];

const EVENTS = ['Typhoon', 'Flood', 'Fire', 'Earthquake', 'Illness / hospitalization', 'Other'];

export default function DisasterFund() {
  const { state, update } = useStore();
  const [amt, setAmt] = useState('');
  const [claim, setClaim] = useState({ event: EVENTS[0], description: '', amount: '' });

  const avgExpenses = useMemo(() => mean(monthlySummaries(state.entries).map((m) => m.expenses)), [state.entries]);
  const total = state.fund.contributions.reduce((a, c) => a + c.amount, 0);
  const target = avgExpenses * state.fund.monthsTarget;
  const monthsCovered = avgExpenses ? total / avgExpenses : 0;
  const ready = CHECKLIST.filter((c) => state.fund.checklist[c.id]).length;

  const setFund = (patch: Partial<typeof state.fund>) => update((s) => ({ ...s, fund: { ...s.fund, ...patch } }));

  const addContribution = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amt);
    if (!n) return;
    setFund({ contributions: [...state.fund.contributions, { id: uid(), date: today(), amount: n }] });
    setAmt('');
  };

  const fileClaim = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(claim.amount);
    if (!n || !claim.description.trim()) return;
    const c: Claim = { id: `CLM-${Date.now().toString().slice(-6)}`, date: today(), event: claim.event, description: claim.description.trim(), amount: n, status: 'filed' };
    update((s) => ({ ...s, claims: [c, ...s.claims] }));
    setClaim({ ...claim, description: '', amount: '' });
  };

  const advanceClaim = (id: string) =>
    update((s) => ({ ...s, claims: s.claims.map((c) => (c.id === id ? { ...c, status: c.status === 'filed' ? 'processing' : 'paid' } : c)) }));

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Emergency fund" value={php(total)} tone={total >= target ? 'good' : 'warn'} />
        <Stat label="Months covered" value={monthsCovered.toFixed(1)} sub={`Goal: ${state.fund.monthsTarget} months`} />
        <Stat label="Avg monthly expenses" value={php(avgExpenses)} />
        <Stat label="Readiness checklist" value={`${ready}/${CHECKLIST.length}`} tone={ready === CHECKLIST.length ? 'good' : 'warn'} />
      </div>

      <Card title="Build your typhoon fund">
        <Progress value={target ? total / target : 0} tone={total >= target ? 'good' : 'warn'} />
        <p className="muted">{php(total)} of {php(target)} — enough to keep the store running if you have to close.</p>
        <Field label={`Target: ${state.fund.monthsTarget} months of expenses`}>
          <input type="range" min="1" max="6" value={state.fund.monthsTarget} onChange={(e) => setFund({ monthsTarget: Number(e.target.value) })} />
        </Field>
        <form className="row" onSubmit={addContribution}>
          <input type="number" min="1" placeholder={`${cur()} amount`} value={amt} onChange={(e) => setAmt(e.target.value)} />
          <button className="btn">Add to fund</button>
        </form>
        {target > total && <p className="note">Tip: saving {php((target - total) / 6)} a month reaches your goal in 6 months — before the next typhoon season.</p>}
      </Card>

      <Card title="Readiness checklist">
        {CHECKLIST.map((c) => (
          <label key={c.id} className="check-row">
            <input type="checkbox" checked={!!state.fund.checklist[c.id]} onChange={(e) => setFund({ checklist: { ...state.fund.checklist, [c.id]: e.target.checked } })} />
            {c.label}
          </label>
        ))}
      </Card>

      <Card title="File a microinsurance claim">
        <form className="form" onSubmit={fileClaim}>
          <Field label="What happened?">
            <select value={claim.event} onChange={(e) => setClaim({ ...claim, event: e.target.value })}>{EVENTS.map((x) => <option key={x}>{x}</option>)}</select>
          </Field>
          <Field label="Describe the damage"><textarea rows={2} value={claim.description} onChange={(e) => setClaim({ ...claim, description: e.target.value })} required /></Field>
          <Field label={`Estimated loss (${cur()})`}><input type="number" min="1" value={claim.amount} onChange={(e) => setClaim({ ...claim, amount: e.target.value })} required /></Field>
          <button className="btn">Submit claim</button>
        </form>
        <p className="note warn">Scam alert: after disasters, fake “ayuda” and insurance agents ask for fees or your OTP. Real claims never require upfront payment.</p>
      </Card>

      <Card title="Claims & emergency contacts">
        {state.claims.length === 0 ? <Empty>No claims filed.</Empty> : (
          <ul className="list">
            {state.claims.map((c) => (
              <li key={c.id} className="row-between">
                <span><b>{c.id}</b> · {c.event} · {php(c.amount)}<br /><small className="muted">{c.date} — {c.description}</small></span>
                <span>
                  <Badge kind={c.status === 'paid' ? 'good' : 'neutral'}>{c.status}</Badge>
                  {c.status !== 'paid' && <button className="link" onClick={() => advanceClaim(c.id)}>advance (demo)</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
        <h4>Emergency hotlines</h4>
        <ul className="list">
          <li><b>911</b> — National emergency hotline</li>
          <li><b>1326</b> — CICC scam & cybercrime hotline</li>
          <li>Your barangay / city DRRMO — save their number before typhoon season</li>
        </ul>
      </Card>
    </div>
  );
}
