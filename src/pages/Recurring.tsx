import { useState } from 'react';
import { Play, Plus, Repeat, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { advanceDate } from '../lib/accounting';
import { EXPENSE_CATS, SALE_CATS } from '../lib/categories';
import { php, php2, today, uid } from '../lib/format';
import type { PayMethod, RecurringFrequency } from '../lib/types';
import { Card, Empty, Field, Stat } from '../components/ui';

const FREQ: Record<RecurringFrequency, string> = { weekly: 'Every week', monthly: 'Every month', quarterly: 'Every 3 months', yearly: 'Every year' };
const PER_MONTH: Record<RecurringFrequency, number> = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };

export default function Recurring() {
  const { state, update, flash } = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState<'sale' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATS[0]);
  const [method, setMethod] = useState<PayMethod>('cash');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [nextDate, setNextDate] = useState(today());

  const active = state.recurring.filter((r) => r.active);
  const monthlyOut = active.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount * PER_MONTH[r.frequency], 0);
  const monthlyIn = active.filter((r) => r.type === 'sale').reduce((a, r) => a + r.amount * PER_MONTH[r.frequency], 0);
  const next = [...active].sort((a, b) => a.nextDate.localeCompare(b.nextDate))[0];

  const postNow = (id: string) => {
    const r = state.recurring.find((x) => x.id === id)!;
    update((s) => ({
      ...s,
      entries: [...s.entries, { id: uid(), date: today(), type: r.type, amount: r.amount, category: r.category, method: r.method, note: `${r.name} (recurring)`, ref: r.id }],
      recurring: s.recurring.map((x) => (x.id === id ? { ...x, nextDate: advanceDate(x.nextDate > today() ? x.nextDate : today(), x.frequency) } : x)),
    }));
    flash('Posted', `${r.name}: ${php2(r.amount)} added to your books.`);
  };

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Active templates" value={active.length} />
        <Stat label="Fixed costs / month" value={php(monthlyOut)} />
        <Stat label="Regular income / month" value={php(monthlyIn)} />
        <Stat label="Next to post" value={next ? next.nextDate : '—'} sub={next?.name} />
      </div>

      <Card title="Recurring transactions" className="span-2">
        <p className="muted">Rent, utilities, salaries or regular contracts post to your books by themselves on their date, so you never forget to record them.</p>
        {state.recurring.length === 0 ? <Empty>No recurring transactions yet.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Type</th><th>How often</th><th>Next date</th><th className="num">Amount</th><th>Active</th><th /></tr></thead>
              <tbody>
                {state.recurring.map((r) => (
                  <tr key={r.id} className={r.active ? '' : 'muted'}>
                    <td><Repeat size={14} className="ico" /> <b>{r.name}</b><br /><small className="muted">{r.category}</small></td>
                    <td>{r.type === 'sale' ? 'Income' : 'Expense'}</td>
                    <td>{FREQ[r.frequency]}</td>
                    <td className="nowrap">{r.nextDate}</td>
                    <td className="num nowrap">{php2(r.amount)}</td>
                    <td>
                      <label className="switch"><input type="checkbox" checked={r.active} aria-label={`${r.name} active`} onChange={() => update((s) => ({ ...s, recurring: s.recurring.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)) }))} /><span /></label>
                    </td>
                    <td className="num nowrap">
                      <button className="btn ghost sm" onClick={() => postNow(r.id)} disabled={!r.active}><Play size={13} /> Post now</button>{' '}
                      <button className="icon-btn" aria-label="Delete" onClick={() => update((s) => ({ ...s, recurring: s.recurring.filter((x) => x.id !== r.id) }))}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="New recurring transaction" className="span-2">
        <form className="form" onSubmit={(e) => {
          e.preventDefault();
          const n = Number(amount);
          if (!name.trim() || !(n > 0)) return;
          update((s) => ({ ...s, recurring: [...s.recurring, { id: uid(), name: name.trim(), type, amount: n, category, method, frequency, nextDate, active: true }] }));
          flash('Recurring transaction saved', `${name.trim()} will post ${FREQ[frequency].toLowerCase()} from ${nextDate}.`);
          setName(''); setAmount('');
        }}>
          <div className="split">
            <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Stall rent" required /></Field>
            <Field label="Type">
              <div className="seg">{(['expense', 'sale'] as const).map((t) => <button type="button" key={t} className={type === t ? 'on' : ''} onClick={() => { setType(t); setCategory(t === 'sale' ? SALE_CATS[0] : EXPENSE_CATS[0]); }}>{t === 'sale' ? 'Income' : 'Expense'}</button>)}</div>
            </Field>
          </div>
          <div className="split">
            <Field label="Amount"><input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
            <Field label="Category"><select value={category} onChange={(e) => setCategory(e.target.value)}>{(type === 'sale' ? SALE_CATS : EXPENSE_CATS).map((c) => <option key={c}>{c}</option>)}</select></Field>
          </div>
          <div className="split">
            <Field label="How often"><select value={frequency} onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}>{(Object.keys(FREQ) as RecurringFrequency[]).map((f) => <option key={f} value={f}>{FREQ[f]}</option>)}</select></Field>
            <Field label="First date"><input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} /></Field>
          </div>
          <Field label="Paid with">
            <div className="seg">{(['cash', 'ewallet', 'bank'] as const).map((m) => <button type="button" key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m === 'ewallet' ? 'E-wallet' : m === 'bank' ? 'Bank' : 'Cash'}</button>)}</div>
          </Field>
          <button className="btn"><Plus size={16} /> Save template</button>
        </form>
      </Card>
    </div>
  );
}
