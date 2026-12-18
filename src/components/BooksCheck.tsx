import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, Coins, Lightbulb, SearchCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { booksCheck, countCash, expectedCash, type CheckLevel } from '../lib/books';
import { chartOfAccounts } from '../lib/accounting';
import { php, today } from '../lib/format';

const LEVEL: Record<CheckLevel, { label: string; Icon: typeof AlertTriangle }> = {
  fix: { label: 'Fix this', Icon: AlertTriangle },
  check: { label: 'Please check', Icon: SearchCheck },
  tip: { label: 'Tip', Icon: Lightbulb },
};

/** Count the drawer and compare it with what the books say. */
export function CashCount({ onDone }: { onDone?: () => void }) {
  const { state, update, flash } = useStore();
  const [v, setV] = useState('');
  const [result, setResult] = useState<number | null>(null);
  const expected = expectedCash(state);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(v);
    if (!(n >= 0) || v === '') return;
    let diff = 0;
    update((s) => { const r = countCash(s, n, today()); diff = r.diff; return r.state; });
    window.setTimeout(() => { setResult(diff); if (Math.abs(diff) < 1) flash('Your cash matches', 'The drawer and your books agree.'); }, 0);
  };
  if (result !== null && Math.abs(result) >= 1) {
    return (
      <div className="cash-result bad">
        <b>{result < 0 ? `Short by ${php(-result)}` : `${php(result)} extra`}</b>
        <p>{result < 0 ? 'There is less cash than your records say. Most often a cash expense (stock, transport, load) wasn’t written down.' : 'There is more cash than your records say. Most often a cash sale wasn’t written down.'}</p>
        <div className="row gap wrap">
          <a className="btn sm" href={`#/books?add=${result < 0 ? 'expense' : 'sale'}`} onClick={onDone}>Add the missing {result < 0 ? 'expense' : 'sale'}</a>
          <button className="btn ghost sm" onClick={() => { update((s) => ({ ...s, ui: { ...s.ui, cashMismatch: undefined } })); flash('Count accepted', 'Centimo starts again from the amount you counted.'); setResult(null); onDone?.(); }}>I can’t find it — accept my count</button>
        </div>
      </div>
    );
  }
  if (result !== null) return <p className="cash-result ok"><CheckCircle2 size={16} /> Your cash matches your books. Nice!</p>;
  return (
    <form className="cash-count" onSubmit={submit}>
      <p className="muted small">Your books say the drawer should have <b>{php(expected)}</b>. Count the bills and coins, then type the total.</p>
      <div className="row gap">
        <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Total counted" value={v} onChange={(e) => setV(e.target.value)} aria-label="Cash counted" />
        <button className="btn" disabled={v === ''}><Coins size={16} /> Check</button>
      </div>
    </form>
  );
}

/** What’s missing or doesn’t add up in the books, and what to do next. */
export function BooksCheckCard({ compact = false }: { compact?: boolean }) {
  const { state, update } = useStore();
  const t = today();
  const coa = useMemo(() => chartOfAccounts(state, t), [state, t]);
  const own = coa.filter((a) => a.type === 'Asset').reduce((a, x) => a + x.balance, 0);
  const owe = coa.filter((a) => a.type === 'Liability').reduce((a, x) => a + x.balance, 0);
  const chk = useMemo(() => booksCheck(state, t, own, owe), [state, t, own, owe]);
  const [counting, setCounting] = useState(() => window.location.hash.includes('count=1'));
  const [all, setAll] = useState(false);
  const problems = chk.issues.filter((i) => i.level !== 'tip');
  const fine = (id: string) => update((s) => ({ ...s, ui: { ...s.ui, okChecks: [...(s.ui.okChecks ?? []), id] } }));

  if (compact) {
    if (!problems.length) return null;
    return (
      <a className="books-banner" href="#/books">
        <AlertTriangle size={18} aria-hidden />
        <span><b>{problems.length} thing{problems.length === 1 ? '' : 's'} to fix in your books</b> {problems[0].title}</span>
        <ChevronRight size={16} aria-hidden />
      </a>
    );
  }
  const shown = all ? chk.issues : chk.issues.slice(0, 4);
  return (
    <section className={`card span-2 books-check ${chk.ok ? 'ok' : 'bad'}`} id="books-check" aria-label="Books check">
      <header className="bc-head">
        <span className="bc-icon">{chk.ok ? <CheckCircle2 size={22} /> : <AlertTriangle size={22} />}</span>
        <span>
          <small>Books check</small>
          <b>{chk.ok ? 'Your books look complete' : `${problems.length} thing${problems.length === 1 ? '' : 's'} missing or not adding up`}</b>
        </span>
        <button className="btn ghost sm" onClick={() => setCounting((c) => !c)}><Coins size={15} /> {counting ? 'Close' : 'Count my cash'}</button>
      </header>
      <div className="bc-equation" aria-label="What you own minus what you owe">
        <div><small>What you own</small><b>{php(chk.own)}</b></div><i>−</i>
        <div><small>What you owe</small><b>{php(chk.owe)}</b></div><i>=</i>
        <div><small>Yours (owner’s equity)</small><b>{php(chk.own - chk.owe)}</b></div>
        <div className="bc-cash"><small>Cash in the drawer (by your books)</small><b>{php(chk.cash)}</b></div>
      </div>
      {counting && <CashCount onDone={() => setCounting(false)} />}
      {chk.issues.length === 0 ? <p className="muted">Nothing missing that Centimo can see. Count your cash now and then to keep it that way.</p> : (
        <ol className="bc-list">
          {shown.map((i) => {
            const L = LEVEL[i.level];
            return (
              <li key={i.id} className={i.level}>
                <span className="bc-tag"><L.Icon size={14} /> {L.label}</span>
                <b>{i.title}</b>
                <p>{i.why}</p>
                <p className="bc-todo"><b>What to do:</b> {i.todo}</p>
                <div className="row gap wrap">
                  {i.action && (i.action.href.includes('count=1')
                    ? <button className="btn sm" onClick={() => { setCounting(true); document.getElementById('books-check')?.scrollIntoView({ behavior: 'smooth' }); }}>{i.action.label}</button>
                    : <a className="btn sm" href={i.action.href}>{i.action.label}</a>)}
                  {i.canDismiss && <button className="btn ghost sm" onClick={() => fine(i.id)}>That’s right</button>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {chk.issues.length > 4 && <button className="link" onClick={() => setAll((a) => !a)}>{all ? 'Show fewer' : `Show all ${chk.issues.length}`}</button>}
    </section>
  );
}
