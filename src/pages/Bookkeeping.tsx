import { useMemo, useState, type FormEvent } from 'react';
import { isPH } from '../lib/jurisdictions';
import { intlSettings } from '../lib/filing';
import { useStore } from '../lib/store';
import { monthlySummaries } from '../lib/finance';
import { download, monthKey, monthLabel, php, toCSV, today, uid, cur } from '../lib/format';
import type { Entry, PayMethod } from '../lib/types';
import { Card, Empty, Field, Stat } from '../components/ui';
import { ReceiptScanner } from '../components/ReceiptScanner';

const SALE_CATS = ['Store sales', 'Food / kakanin', 'Services', 'Online orders', 'Invoice payments', 'Utang collections', 'Other income'];
const EXPENSE_CATS = ['Inventory / restock', 'Rent', 'Electricity', 'Water', 'Salaries', 'Transport', 'Supplies', 'Equipment', 'Loan payment', 'Taxes & permits', 'Income tax (BIR)', 'Other'];
const PERCENTAGE_TAX = 0.03; // non-VAT percentage tax rate (estimate only)

/** Quick-entry parser: "sale 1500 gcash" / "expense 800 transport". */
export function parseQuick(text: string): Partial<Entry> | null {
  const t = text.toLowerCase();
  const amount = Number((t.match(/(\d[\d,]*(\.\d+)?)/)?.[1] ?? '').replace(/,/g, ''));
  if (!amount) return null;
  const type: Entry['type'] = /\b(expense|gastos|bayad|bili|binili|paid|gasto|galastos)\b/.test(t) ? 'expense' : 'sale';
  const method: PayMethod = /\b(gcash|maya|ewallet|e-wallet|qr)\b/.test(t) ? 'ewallet' : /\b(bank|instapay|pesonet|transfer)\b/.test(t) ? 'bank' : 'cash';
  const cats = type === 'sale' ? SALE_CATS : EXPENSE_CATS;
  const category = cats.find((c) => c.toLowerCase().split(/[ /]+/).some((w) => w.length > 3 && t.includes(w))) ?? cats[0];
  return { amount, type, method, category };
}

export default function Bookkeeping() {
  const { state, update } = useStore();
  const [form, setForm] = useState({ type: 'sale' as Entry['type'], amount: '', category: SALE_CATS[0], method: 'cash' as PayMethod, date: today(), note: '' });
  const [quick, setQuick] = useState('');
  const [filterMonth, setFilterMonth] = useState(monthKey(today()));

  const months = useMemo(() => monthlySummaries(state.entries), [state.entries]);
  const sel = months.find((m) => m.month === filterMonth);
  const shown = useMemo(
    () => state.entries.filter((e) => monthKey(e.date) === filterMonth).sort((a, b) => b.date.localeCompare(a.date)),
    [state.entries, filterMonth],
  );
  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    shown.filter((e) => e.type === 'expense').forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [shown]);

  const add = (e: Omit<Entry, 'id'>) => update((s) => ({ ...s, entries: [...s.entries, { ...e, id: uid() }] }));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return;
    add({ type: form.type, amount, category: form.category, method: form.method, date: form.date, note: form.note || undefined });
    setForm((f) => ({ ...f, amount: '', note: '' }));
  };

  const submitQuick = (ev: FormEvent) => {
    ev.preventDefault();
    const p = parseQuick(quick);
    if (!p) return;
    add({ type: p.type!, amount: p.amount!, category: p.category!, method: p.method!, date: today(), note: quick });
    setQuick('');
  };

  const remove = (id: string) => update((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));

  const exportCSV = () =>
    download(
      `puhunan-books-${filterMonth}.csv`,
      toCSV(shown.map((e) => ({ date: e.date, type: e.type, category: e.category, method: e.method, amount: e.amount, note: e.note }))),
    );

  return (
    <div className="grid">
      <Card title="Quick add" className="span-2">
        <form onSubmit={submitQuick} className="row">
          <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder='Type like you talk: "sale 1500 gcash" or "gastos 800 transport"' />
          <button className="btn">Add</button>
        </form>
        <small className="muted">Understands English, Tagalog and Hiligaynon words like gastos, bayad, bili, gcash, bank.</small>
      </Card>

      <ReceiptScanner categories={EXPENSE_CATS} />

      <Card title="New entry">
        <form onSubmit={submit} className="form">
          <div className="seg">
            {(['sale', 'expense'] as const).map((t) => (
              <button type="button" key={t} className={form.type === t ? 'on' : ''} onClick={() => setForm((f) => ({ ...f, type: t, category: (t === 'sale' ? SALE_CATS : EXPENSE_CATS)[0] }))}>
                {t === 'sale' ? '＋ Sale' : '－ Expense'}
              </button>
            ))}
          </div>
          <Field label={`Amount (${cur()})`}>
            <input type="number" min="1" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
          <Field label="Category">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {(form.type === 'sale' ? SALE_CATS : EXPENSE_CATS).map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Paid via">
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PayMethod })}>
              <option value="cash">Cash</option>
              <option value="ewallet">E-wallet / QR</option>
              <option value="bank">Bank transfer</option>
            </select>
          </Field>
          <Field label="Date">
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Note (optional)">
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>
          <button className="btn">Save entry</button>
        </form>
      </Card>

      <Card title="Monthly summary" action={
        <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
          {[...new Set([monthKey(today()), ...months.map((m) => m.month)])].sort().reverse().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
      }>
        <div className="stats">
          <Stat label="Gross sales" value={php(sel?.sales ?? 0)} />
          <Stat label="Expenses" value={php(sel?.expenses ?? 0)} />
          <Stat label="Net income" value={php(sel?.net ?? 0)} tone={(sel?.net ?? 0) >= 0 ? 'good' : 'bad'} />
          {isPH(state.tax.country) ? (
            <Stat label="Est. percentage tax (3%)" value={php((sel?.sales ?? 0) * PERCENTAGE_TAX)} sub="Estimate only — confirm with BIR / your accountant" />
          ) : intlSettings(state.tax).registered && intlSettings(state.tax).rate > 0 ? (
            <Stat label={`Est. ${intlSettings(state.tax).salesTaxName} in sales`} value={php(((sel?.sales ?? 0) * intlSettings(state.tax).rate) / (intlSettings(state.tax).pricesIncludeTax ? 1 + intlSettings(state.tax).rate : 1))} sub="Estimate only — see Tax Helper" />
          ) : null}
        </div>
        <h4>Where the money went</h4>
        {byCategory.length === 0 && <Empty>No expenses this month.</Empty>}
        {byCategory.map(([cat, amt]) => (
          <div key={cat} className="row-between bar-row">
            <span>{cat}</span>
            <div className="mini-bar"><i style={{ width: `${(amt / (sel?.expenses || 1)) * 100}%` }} /></div>
            <b>{php(amt)}</b>
          </div>
        ))}
      </Card>

      <Card title={`Entries · ${monthLabel(filterMonth)}`} className="span-2" action={<button className="btn ghost" onClick={exportCSV} disabled={!shown.length}>Export CSV</button>}>
        {shown.length === 0 ? <Empty>No entries for this month yet.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Via</th><th className="num">Amount</th><th /></tr></thead>
              <tbody>
                {shown.slice(0, 200).map((e) => (
                  <tr key={e.id}>
                    <td>{e.date}</td>
                    <td><span className={`pill ${e.type}`}>{e.type}</span></td>
                    <td>{e.category}{e.note && <small className="muted"> · {e.note}</small>}</td>
                    <td>{e.method === 'ewallet' ? 'E-wallet' : e.method === 'bank' ? 'Bank' : 'Cash'}</td>
                    <td className={`num ${e.type === 'expense' ? 'neg' : ''}`}>{e.type === 'expense' ? '−' : ''}{php(e.amount)}</td>
                    <td><button className="link danger" onClick={() => remove(e.id)} aria-label="Delete entry">✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
