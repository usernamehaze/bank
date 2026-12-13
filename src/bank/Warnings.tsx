import { useMemo, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { earlyWarnings, SIGNAL_LABEL, type SignalType } from '../lib/bank';
import { php, today } from '../lib/format';
import { AllCaughtUp } from '../components/ui';
import { BorrowerDrawer } from './Borrowers';
import { SEV_ICON } from './parts';

export default function Warnings() {
  const { loans, borrowers, borrower, bank, setBank } = useBank();
  const [type, setType] = useState<'all' | SignalType>('all');
  const [showDone, setShowDone] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => earlyWarnings({ loans, borrowers }, today(), php), [loans, borrowers]);
  const done = new Set(bank.reviewedSignals);
  const types = [...new Set(all.map((w) => w.type))];
  const list = all.filter((w) => (type === 'all' || w.type === type) && done.has(w.id) === showDone);
  const sevCount = (s: string) => all.filter((w) => w.severity === s && !done.has(w.id)).length;
  const toggle = (id: string) => setBank((s) => ({ ...s, reviewedSignals: s.reviewedSignals.includes(id) ? s.reviewedSignals.filter((x) => x !== id) : [...s.reviewedSignals, id] }));

  return (
    <div className="grid">
      <section className="card span-2 warn-summary">
        <div><b className="sev-n critical">{sevCount('critical')}</b><span>Act now</span></div>
        <div><b className="sev-n warning">{sevCount('warning')}</b><span>Watch</span></div>
        <div><b className="sev-n info">{sevCount('info')}</b><span>For your information</span></div>
        <p className="muted small">Signals come from repayments and from the records members share through Centimo: sales, bookkeeping, tax filing and blocked scams. They show trouble weeks before a missed payment.</p>
      </section>
      <section className="card span-2">
        <div className="act-tools">
          <div className="chips scroll">
            <button className={`chip ${type === 'all' ? 'on' : ''}`} onClick={() => setType('all')}>All</button>
            {types.map((t) => <button key={t} className={`chip ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>{SIGNAL_LABEL[t]}</button>)}
          </div>
          <label className="check-inline"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show reviewed</label>
        </div>
        {list.length === 0 ? <AllCaughtUp title={showDone ? 'Nothing reviewed yet.' : 'All caught up.'}>No open signals in this view.</AllCaughtUp> : (
          <ul className="signal-list">
            {list.map((w, i) => {
              const Icon = SEV_ICON[w.severity];
              const b = borrower(w.borrowerId);
              return (
                <li key={w.id} className={`signal ${w.severity}`} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                  <span className="warn-icon"><Icon size={16} /></span>
                  <button className="signal-main" onClick={() => setOpen(w.borrowerId)}>
                    <b>{w.title}</b>
                    <small className="muted">{b?.business} · {b?.name} · {SIGNAL_LABEL[w.type]}</small>
                    <small>{w.detail}</small>
                  </button>
                  <button className="btn sm ghost" onClick={() => toggle(w.id)}>{showDone ? <><RotateCcw size={14} /> Reopen</> : <><Check size={14} /> Reviewed</>}</button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {open && <BorrowerDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
