import { useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, EyeOff, Plus, Trash2, Upload, Wand2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { parseStatementCsv, suggestCategory } from '../lib/accounting';
import { EXPENSE_CATS, SALE_CATS } from '../lib/categories';
import { php2, uid } from '../lib/format';
import type { AppState, BankTxn, Entry } from '../lib/types';
import { AllCaughtUp, Card, Empty, Field, Stat } from '../components/ui';

/** Turn reviewed bank lines into book entries. */
function addToBooks(s: AppState, ids: string[], cats: Record<string, string>): AppState {
  const entries: Entry[] = [];
  const bankFeed = s.bankFeed.map((t) => {
    if (!ids.includes(t.id) || t.status !== 'review') return t;
    const category = cats[t.id] ?? t.category ?? suggestCategory(t, s.bankRules) ?? (t.amount > 0 ? 'Other income' : 'Other');
    const entryId = uid();
    entries.push({ id: entryId, date: t.date, type: t.amount > 0 ? 'sale' : 'expense', amount: Math.abs(t.amount), category, method: t.account === 'ewallet' ? 'ewallet' : 'bank', note: t.description, ref: t.id });
    return { ...t, status: 'added' as const, category, entryId };
  });
  return { ...s, bankFeed, entries: [...s.entries, ...entries] };
}

export default function Banking() {
  const { state, update, flash } = useStore();
  const [tab, setTab] = useState<'review' | 'added' | 'excluded' | 'rules'>('review');
  const [cats, setCats] = useState<Record<string, string>>({});
  const [account, setAccount] = useState<'all' | BankTxn['account']>('all');
  const fileRef = useRef<HTMLInputElement>(null);

  const feed = state.bankFeed.filter((t) => account === 'all' || t.account === account);
  const review = feed.filter((t) => t.status === 'review');
  const list = tab === 'rules' ? [] : feed.filter((t) => t.status === tab).sort((a, b) => b.date.localeCompare(a.date));
  const catFor = (t: BankTxn) => cats[t.id] ?? t.category ?? suggestCategory(t, state.bankRules) ?? '';

  const add = (ids: string[]) => {
    const ready = ids.filter((id) => { const t = state.bankFeed.find((x) => x.id === id)!; return catFor(t); });
    if (!ready.length) return flash('Pick a category first', 'Choose what each transaction was for, then add it.', 'warning');
    update((s) => addToBooks(s, ready, cats));
    flash(`${ready.length} transaction(s) added`, 'They are now in your books and reports.');
  };
  const exclude = (id: string) => update((s) => ({ ...s, bankFeed: s.bankFeed.map((t) => (t.id === id ? { ...t, status: 'excluded' } : t)) }));
  const undo = (id: string) => update((s) => {
    const t = s.bankFeed.find((x) => x.id === id)!;
    return { ...s, entries: s.entries.filter((e) => e.id !== t.entryId), bankFeed: s.bankFeed.map((x) => (x.id === id ? { ...x, status: 'review', entryId: undefined } : x)) };
  });

  const importCsv = async (file: File) => {
    const rows = parseStatementCsv(await file.text(), account === 'ewallet' ? 'ewallet' : 'bank');
    if (!rows.length) return flash('Nothing imported', 'We could not find date, description and amount columns in that file.', 'warning');
    update((s) => ({ ...s, bankFeed: [...rows, ...s.bankFeed] }));
    flash(`${rows.length} transaction(s) imported`, 'Review them below.');
    setTab('review');
  };

  const moneyIn = review.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const moneyOut = review.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0);
  const matched = review.filter((t) => suggestCategory(t, state.bankRules)).length;

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Bank & e-wallet balance" value={php2(state.accountBalance)} />
        <Stat label="For review" value={review.length} sub={`${matched} matched by your rules`} tone={review.length ? 'warn' : 'good'} />
        <Stat label="Money in to review" value={php2(moneyIn)} />
        <Stat label="Money out to review" value={php2(moneyOut)} />
      </div>

      <div className="row-between span-2 bank-bar">
        <div className="tabs" role="tablist">
          {([['review', `For review (${state.bankFeed.filter((t) => t.status === 'review').length})`], ['added', 'Categorised'], ['excluded', 'Excluded'], ['rules', `Rules (${state.bankRules.length})`]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        <div className="row">
          <select aria-label="Account" value={account} onChange={(e) => setAccount(e.target.value as typeof account)}>
            <option value="all">All accounts</option><option value="bank">Bank</option><option value="ewallet">E-wallet</option>
          </select>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
          <button className="btn ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> Import CSV</button>
        </div>
      </div>

      {tab !== 'rules' && (
        <Card title={tab === 'review' ? 'Transactions to review' : tab === 'added' ? 'Added to your books' : 'Excluded (personal or duplicates)'} className="span-2"
          action={tab === 'review' && review.length > 0 ? <button className="btn sm" onClick={() => add(review.map((t) => t.id))}><Check size={14} /> Add all with a category</button> : undefined}>
          {list.length === 0 ? (tab === 'review' ? <AllCaughtUp>Every bank and e-wallet transaction is in your books. Import a statement to add more.</AllCaughtUp> : <Empty>Nothing here yet.</Empty>) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Description</th><th>Category</th><th className="num">Amount</th><th /></tr></thead>
                <tbody>
                  {list.map((t) => {
                    const suggested = suggestCategory(t, state.bankRules);
                    const options = t.amount > 0 ? [...SALE_CATS, 'Transfer in'] : [...EXPENSE_CATS, 'Transfer out'];
                    return (
                      <tr key={t.id}>
                        <td className="nowrap">{t.date}</td>
                        <td>{t.amount > 0 ? <ArrowDownLeft size={14} className="ico" /> : <ArrowUpRight size={14} className="ico" />} {t.description}<br /><small className="muted">{t.account === 'ewallet' ? 'E-wallet' : 'Bank'}</small></td>
                        <td>
                          {tab === 'review' ? (
                            <>
                              <select aria-label={`Category for ${t.description}`} value={catFor(t)} onChange={(e) => setCats({ ...cats, [t.id]: e.target.value })}>
                                <option value="">Choose…</option>
                                {options.map((c) => <option key={c}>{c}</option>)}
                              </select>
                              {suggested && !cats[t.id] && <small className="muted rule-hit"><Wand2 size={12} className="ico" /> From a rule</small>}
                            </>
                          ) : t.category ?? '—'}
                        </td>
                        <td className={`num nowrap ${t.amount > 0 ? '' : 'muted'}`}><b>{t.amount > 0 ? '+' : '−'}{php2(Math.abs(t.amount))}</b></td>
                        <td className="num nowrap">
                          {tab === 'review' && <><button className="btn sm" onClick={() => add([t.id])}>Add</button> <button className="icon-btn" title="Exclude" aria-label="Exclude" onClick={() => exclude(t.id)}><EyeOff size={15} /></button></>}
                          {tab !== 'review' && <button className="btn ghost sm" onClick={() => undo(t.id)}>Undo</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'rules' && <Rules />}
    </div>
  );
}

function Rules() {
  const { state, update, flash } = useStore();
  const [contains, setContains] = useState('');
  const [direction, setDirection] = useState<'in' | 'out' | 'any'>('out');
  const [category, setCategory] = useState(EXPENSE_CATS[0]);
  const options = direction === 'in' ? SALE_CATS : direction === 'out' ? EXPENSE_CATS : [...SALE_CATS, ...EXPENSE_CATS];
  const hits = (c: string) => state.bankFeed.filter((t) => t.status === 'review' && t.description.toLowerCase().includes(c.toLowerCase())).length;
  return (
    <>
      <Card title="Bank rules" className="span-2">
        <p className="muted">Rules pick the category for you when a transaction's description matches. You still confirm before anything goes into your books.</p>
        {state.bankRules.length === 0 ? <Empty>No rules yet.</Empty> : (
          <ul className="list">
            {state.bankRules.map((r) => (
              <li key={r.id} className="row-between">
                <span>If description contains <b>“{r.contains}”</b> {r.direction !== 'any' && <>and money is <b>{r.direction === 'in' ? 'coming in' : 'going out'}</b></>} → <b>{r.category}</b> <small className="muted">· {hits(r.contains)} waiting</small></span>
                <button className="icon-btn" aria-label="Delete rule" onClick={() => update((s) => ({ ...s, bankRules: s.bankRules.filter((x) => x.id !== r.id) }))}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="New rule" className="span-2">
        <form className="form" onSubmit={(e) => {
          e.preventDefault();
          if (!contains.trim()) return;
          update((s) => ({ ...s, bankRules: [...s.bankRules, { id: uid(), contains: contains.trim(), direction, category }] }));
          flash('Rule saved', `${hits(contains.trim())} transaction(s) waiting for review now match it.`);
          setContains('');
        }}>
          <div className="split">
            <Field label="Description contains"><input value={contains} onChange={(e) => setContains(e.target.value)} placeholder="e.g. MERALCO, GCASH IN" required /></Field>
            <Field label="Money">
              <div className="seg">{(['in', 'out', 'any'] as const).map((d) => <button type="button" key={d} className={direction === d ? 'on' : ''} onClick={() => { setDirection(d); setCategory(d === 'in' ? SALE_CATS[0] : EXPENSE_CATS[0]); }}>{d === 'in' ? 'In' : d === 'out' ? 'Out' : 'Either'}</button>)}</div>
            </Field>
          </div>
          <Field label="Then categorise as"><select value={category} onChange={(e) => setCategory(e.target.value)}>{options.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <button className="btn"><Plus size={16} /> Save rule</button>
        </form>
      </Card>
    </>
  );
}
