import { useMemo } from 'react';
import { useStore } from '../lib/store';
import { scoreBusiness, MAX_DEBT_SERVICE, REFERENCE_RATE, REFERENCE_TERM } from '../lib/creditScore';
import { pct, php, today } from '../lib/format';
import { go } from '../lib/nav';
import { Card, Field, Gauge, Progress, Stat } from '../components/ui';
import type { BusinessProfile } from '../lib/types';

export default function CreditScore() {
  const { state, update } = useStore();
  const r = useMemo(() => scoreBusiness(state.profile, state.entries), [state.profile, state.entries]);
  const color = r.score >= 670 ? 'var(--good)' : r.score >= 580 ? 'var(--warn)' : 'var(--bad)';
  const setProfile = (patch: Partial<BusinessProfile>) => update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  const weakest = [...r.factors].sort((a, b) => a.score * a.weight - b.score * b.weight).slice(0, 2);

  return (
    <div className="grid">
      <Card title="Your business credit score">
        <Gauge value={r.score} min={300} max={850} label={r.grade} color={color} />
        {r.limitedData && <p className="note warn">Limited data: only {r.monthsOfRecords} month(s) of records. Keep logging to get a more accurate score.</p>}
        <p className="muted center">Built from your own bookkeeping, payments and bills — no formal credit history needed.</p>
      </Card>

      <Card title="Loan readiness">
        <div className="stats">
          <Stat label="Avg monthly sales" value={php(r.avgMonthlySales)} />
          <Stat label="Avg monthly net" value={php(r.avgMonthlyNet)} />
          <Stat label="Comfortable payment" value={`${php(r.affordableMonthlyPayment)}/mo`} sub={`${pct(MAX_DEBT_SERVICE)} of net profit, minus current debts`} />
          <Stat label="Suggested loan" value={php(r.recommendedLoan)} sub={`${REFERENCE_TERM} months at ~${pct(REFERENCE_RATE)}/yr`} tone="good" />
        </div>
        <div className="row">
          <button className="btn" onClick={() => go('loans')}>Apply now</button>
          <button className="btn ghost" onClick={() => window.print()}>Print lender report</button>
        </div>
      </Card>

      <Card title="What makes up your score" className="span-2">
        <div className="factors">
          {r.factors.map((f) => (
            <div key={f.key} className="factor">
              <div className="row-between">
                <b>{f.label}</b>
                <small>{Math.round(f.score * f.weight)} / {f.weight} pts</small>
              </div>
              <Progress value={f.score} tone={f.score >= 0.7 ? 'good' : f.score >= 0.4 ? 'warn' : 'bad'} />
              <small className="muted">{f.detail}</small>
            </div>
          ))}
        </div>
      </Card>

      <Card title="How to raise your score">
        <ol className="tips">
          {weakest.map((f) => <li key={f.key}><b>{f.label}:</b> {f.tip}</li>)}
          <li>Pay loans on time — late payments with any lender hurt your chances everywhere.</li>
        </ol>
      </Card>

      <Card title="Business profile">
        <div className="form">
          <Field label="Months in operation">
            <input type="number" min="0" value={state.profile.monthsOperating} onChange={(e) => setProfile({ monthsOperating: Number(e.target.value) })} />
          </Field>
          <Field label="Current monthly loan payments (₱)" hint="Include coop, bank, lending apps and 5-6 lenders">
            <input type="number" min="0" value={state.profile.existingMonthlyDebt} onChange={(e) => setProfile({ existingMonthlyDebt: Number(e.target.value) })} />
          </Field>
          <Field label={`Bills paid on time: ${pct(state.profile.billsOnTimeRate)}`}>
            <input type="range" min="0" max="1" step="0.01" value={state.profile.billsOnTimeRate} onChange={(e) => setProfile({ billsOnTimeRate: Number(e.target.value) })} />
          </Field>
        </div>
      </Card>

      <div className="print-only print-target span-2">
        <h2>Lender Report — {state.profile.businessName}</h2>
        <p>Owner: {state.profile.owner} · {state.profile.location} · Generated {today()}</p>
        <p>Score: <b>{r.score}</b> ({r.grade}) · Suggested loan: {php(r.recommendedLoan)} · Comfortable payment {php(r.affordableMonthlyPayment)}/mo</p>
        <ul>{r.factors.map((f) => <li key={f.key}>{f.label}: {Math.round(f.score * f.weight)}/{f.weight} — {f.detail}</li>)}</ul>
      </div>
    </div>
  );
}
