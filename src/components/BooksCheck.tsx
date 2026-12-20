import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, Coins, Lightbulb, SearchCheck, Undo2, Wand2 } from 'lucide-react';
import type { AppState } from '../lib/types';
import { useStore } from '../lib/store';
import { booksCheck, countCash, expectedCash, type BookIssue, type CheckLevel } from '../lib/books';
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
    window.setTimeout(() => {
      if (Math.abs(diff) < 1) { setResult(diff); flash('Your cash matches', 'The drawer and your books agree.'); return; }
      // Not matching: the "Fix this" item at the top of the list says by how much and what to do.
      onDone?.();
      window.setTimeout(() => document.querySelector('.bc-list li.mismatch')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }, 0);
  };
  if (result !== null) return <p className="cash-result ok"><CheckCircle2 size={16} /> Your cash matches your books. Nice!</p>;
  return (
    <form className="cash-count" onSubmit={submit}>
      <p className="muted small">{expected < 0 ? <>Your books show <b>less than ₱0</b> in the drawer, so a sale or money you put in is missing.</> : <>Your books say the drawer should have <b className="money">{php(expected)}</b>.</>} Count the bills and coins, then type the total.</p>
      <div className="row gap">
        <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Total counted" value={v} onChange={(e) => setV(e.target.value)} aria-label="Cash counted" />
        <button className="btn" disabled={v === ''}><Coins size={16} /> Check</button>
      </div>
    </form>
  );
}

/** What’s missing or doesn’t add up in the books, and what to do next. */
export function BooksCheckCard({ compact = false }: { compact?: boolean }) {
  const { state, update, flash } = useStore();
  const t = today();
  const coa = useMemo(() => chartOfAccounts(state, t), [state, t]);
  const own = coa.filter((a) => a.type === 'Asset').reduce((a, x) => a + x.balance, 0);
  const owe = coa.filter((a) => a.type === 'Liability').reduce((a, x) => a + x.balance, 0);
  const chk = useMemo(() => booksCheck(state, t, own, owe), [state, t, own, owe]);
  const [counting, setCounting] = useState(() => window.location.hash.includes('count=1'));
  const [all, setAll] = useState(false);
  const problems = chk.issues.filter((i) => i.level !== 'tip');
  const [ask, setAsk] = useState<string | 'all' | null>(null);
  const [undo, setUndo] = useState<{ prev: AppState; what: string } | null>(null);
  const fixable = chk.issues.filter((i) => i.fix);
  const runFixes = (list: BookIssue[]) => {
    const prev = state;
    update((x) => list.reduce((acc, i) => (i.fix ? i.fix.apply(acc) : acc), x));
    setUndo({ prev, what: list.length === 1 ? list[0].fix!.label : `${list.length} fixes` });
    setAsk(null);
    flash(list.length === 1 ? 'Fixed' : `${list.length} things fixed`, 'You can undo this from the Books check.');
  };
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
      {undo && (
        <div className="bc-undo" role="status">
          <CheckCircle2 size={16} aria-hidden /> <span>Done: {undo.what}.</span>
          <button className="btn ghost sm" onClick={() => { const p = undo.prev; update(() => p); setUndo(null); flash('Undone', 'Your books are back to how they were.'); }}><Undo2 size={14} /> Undo</button>
        </div>
      )}
      {fixable.length > 1 && ask !== 'all' && (
        <button className="btn bc-fixall" onClick={() => setAsk('all')}><Wand2 size={16} /> Fix everything I can ({fixable.length})</button>
      )}
      {ask === 'all' && (
        <div className="bc-confirm">
          <b>Centimo will make these changes:</b>
          <ul>{fixable.map((i) => <li key={i.id}><b>{i.fix!.label}.</b> {i.fix!.explain}</li>)}</ul>
          <p className="muted small">Things only you can do, like counting your cash or paying a bill, stay on the list. You can undo this.</p>
          <div className="row gap wrap"><button className="btn sm" onClick={() => runFixes(fixable)}>Yes, fix these</button><button className="btn ghost sm" onClick={() => setAsk(null)}>Cancel</button></div>
        </div>
      )}
      <div className="bc-equation" aria-label="What you own minus what you owe">
        <div><small>What you own</small><b className="money">{php(chk.own)}</b></div><i>−</i>
        <div><small>What you owe</small><b className="money">{php(chk.owe)}</b></div><i>=</i>
        <div><small>Yours (owner’s equity)</small><b className="money">{php(chk.own - chk.owe)}</b></div>
        <div className="bc-cash"><small>Cash in the drawer (by your books)</small><b className="money">{php(chk.cash)}</b></div>
      </div>
      {counting && <CashCount onDone={() => setCounting(false)} />}
      {chk.issues.length === 0 ? <p className="muted">Nothing missing that Centimo can see. Count your cash now and then to keep it that way.</p> : (
        <ol className="bc-list">
          {shown.map((i) => {
            const L = LEVEL[i.level];
            return (
              <li key={i.id} className={`${i.level}${i.id.startsWith('mismatch') ? ' mismatch' : ''}`}>
                <span className="bc-tag"><L.Icon size={14} /> {L.label}</span>
                <b>{i.title}</b>
                <p>{i.why}</p>
                <p className="bc-todo"><b>What to do:</b> {i.todo}</p>
                {ask === i.id && i.fix && (
                  <div className="bc-confirm">
                    <p><b>{i.fix.label}:</b> {i.fix.explain}</p>
                    <div className="row gap wrap"><button className="btn sm" onClick={() => runFixes([i])}>Yes, do it</button><button className="btn ghost sm" onClick={() => setAsk(null)}>Cancel</button></div>
                  </div>
                )}
                <div className="row gap wrap">
                  {i.fix && ask !== i.id && <button className="btn sm bc-fix" onClick={() => setAsk(i.id)}><Wand2 size={14} /> Fix it for me</button>}
                  {i.action && (i.action.href.includes('count=1')
                    ? <button className="btn sm" onClick={() => { setCounting(true); document.getElementById('books-check')?.scrollIntoView({ behavior: 'smooth' }); }}>{i.action.label}</button>
                    : <a className={`btn sm ${i.fix ? 'ghost' : ''}`} href={i.action.href}>{i.action.label}</a>)}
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
