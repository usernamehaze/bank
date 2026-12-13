import { useState, type FormEvent } from 'react';
import { Plus, Trash2, Truck, Wallet, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { billBalance, billPaid, billStatus, billTotal, payablesSummary, type BillStatus } from '../lib/accounting';
import { EXPENSE_CATS } from '../lib/categories';
import { php, php2, today, uid } from '../lib/format';
import type { Bill, LineItem, PayMethod } from '../lib/types';
import { Badge, Card, Empty, Field, SlideToConfirm, Stat } from '../components/ui';

const STATUS: Record<BillStatus, ['good' | 'warning' | 'critical' | 'neutral', string]> = {
  paid: ['good', 'Paid'], partial: ['neutral', 'Partly paid'], overdue: ['critical', 'Overdue'], due: ['warning', 'Unpaid'],
};
const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function Bills() {
  const { state, update, flash } = useStore();
  const [tab, setTab] = useState<'unpaid' | 'all' | 'new' | 'suppliers'>('unpaid');
  const [payFor, setPayFor] = useState<string | null>(null);
  const t = today();
  const sum = payablesSummary(state.bills, t);
  const supplier = (id: string) => state.suppliers.find((v) => v.id === id);
  const paidThisMonth = state.bills.flatMap((b) => b.payments).filter((p) => p.date.slice(0, 7) === t.slice(0, 7)).reduce((a, p) => a + p.amount, 0);
  const list = [...state.bills].filter((b) => tab === 'all' || billBalance(b) > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Unpaid bills" value={php(sum.unpaid)} sub={`${state.bills.filter((b) => billBalance(b) > 0).length} bill(s)`} tone={sum.unpaid ? 'warn' : 'good'} />
        <Stat label="Overdue" value={php(sum.overdue)} sub={`${sum.overdueCount} bill(s)`} tone={sum.overdueCount ? 'bad' : 'good'} />
        <Stat label="Due in 7 days" value={php(sum.dueSoon)} />
        <Stat label="Paid this month" value={php(paidThisMonth)} tone="good" />
      </div>

      <div className="tabs span-2" role="tablist">
        {([['unpaid', 'Unpaid'], ['all', 'All bills'], ['new', '+ New bill'], ['suppliers', `Suppliers (${state.suppliers.length})`]] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {(tab === 'unpaid' || tab === 'all') && (
        <Card title={tab === 'unpaid' ? 'Bills to pay' : 'All bills'} className="span-2">
          {list.length === 0 ? <Empty>No bills to pay. Nice!</Empty> : (
            <div className="table-wrap">
              <table className="bills-table">
                <thead><tr><th>Supplier</th><th>Bill no.</th><th>Due</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th><th /></tr></thead>
                <tbody>
                  {list.map((b) => {
                    const [kind, label] = STATUS[billStatus(b, t)];
                    return (
                      <tr key={b.id}>
                        <td className="c-sup"><b>{supplier(b.supplierId)?.name ?? 'Unknown'}</b><br /><small className="muted">{b.category}</small></td>
                        <td className="hide-sm">{b.number}</td>
                        <td className="nowrap c-due"><span className="mobile-only-inline muted">Due </span>{b.dueDate}</td>
                        <td className="c-status"><Badge kind={kind}>{label}</Badge></td>
                        <td className="num hide-sm">{php2(billTotal(b))}</td>
                        <td className="num c-bal"><b>{php2(billBalance(b))}</b></td>
                        <td className="num c-act">
                          {billBalance(b) > 0 && <button className="btn sm" onClick={() => setPayFor(b.id)}><Wallet size={14} /> Pay</button>}
                          {billBalance(b) <= 0 && <small className="muted">Paid {b.payments.at(-1)?.date}</small>}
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

      {tab === 'new' && <NewBill onDone={() => setTab('unpaid')} />}
      {tab === 'suppliers' && <Suppliers />}

      {payFor && (() => {
        const b = state.bills.find((x) => x.id === payFor)!;
        return <PaySheet bill={b} supplierName={supplier(b.supplierId)?.name ?? ''} onClose={() => setPayFor(null)} onPay={(amount, method, date) => {
          const entryId = uid();
          update((s) => ({
            ...s,
            bills: s.bills.map((x) => (x.id === b.id ? { ...x, payments: [...x.payments, { id: uid(), date, amount, method }] } : x)),
            entries: [...s.entries, { id: entryId, date, type: 'expense', amount, category: b.category, method, note: `Bill ${b.number} · ${supplier(b.supplierId)?.name ?? ''}`, ref: b.id }],
            accountBalance: method === 'cash' ? s.accountBalance : s.accountBalance - amount,
            profile: method === 'cash' ? { ...s.profile, cashOnHand: Math.max(0, s.profile.cashOnHand - amount) } : s.profile,
          }));
          flash('Bill paid', `${php2(amount)} to ${supplier(b.supplierId)?.name}. Added to your expenses.`);
          setPayFor(null);
        }} />;
      })()}
    </div>
  );
}

function PaySheet({ bill, supplierName, onClose, onPay }: { bill: Bill; supplierName: string; onClose: () => void; onPay: (amount: number, method: PayMethod, date: string) => void }) {
  const [amount, setAmount] = useState(String(billBalance(bill)));
  const [method, setMethod] = useState<PayMethod>('bank');
  const [date, setDate] = useState(today());
  const n = Number(amount);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label="Pay bill" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (n > 0) onPay(Math.min(n, billBalance(bill)), method, date); }}>
        <div className="sheet-grip" />
        <div className="row-between"><h3>Pay {supplierName}</h3><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <p className="muted">Bill {bill.number} · total {php2(billTotal(bill))} · paid {php2(billPaid(bill))}</p>
        <div className="form">
          <Field label="Amount"><input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
          <Field label="Paid from">
            <div className="seg">{(['cash', 'ewallet', 'bank'] as const).map((m) => <button type="button" key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{m === 'ewallet' ? 'E-wallet' : m === 'bank' ? 'Bank' : 'Cash'}</button>)}</div>
          </Field>
          <Field label="Payment date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <SlideToConfirm label={`Slide to pay ${php2(Math.min(n || 0, billBalance(bill)))}`} doneLabel="Paid" disabled={!(n > 0)} onConfirm={() => onPay(Math.min(n, billBalance(bill)), method, date)} />
        </div>
      </form>
    </div>
  );
}

function NewBill({ onDone }: { onDone: () => void }) {
  const { state, update, flash } = useStore();
  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id ?? '');
  const [newSupplier, setNewSupplier] = useState('');
  const [number, setNumber] = useState('');
  const [date, setDate] = useState(today());
  const terms = state.suppliers.find((v) => v.id === supplierId)?.terms ?? 15;
  const [dueDate, setDueDate] = useState(addDays(today(), terms));
  const [category, setCategory] = useState('Inventory / restock');
  const [items, setItems] = useState<LineItem[]>([{ description: '', qty: 1, price: 0 }]);
  const total = items.reduce((a, i) => a + i.qty * i.price, 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    let sid = supplierId;
    const clean = items.filter((i) => i.description.trim() && i.qty > 0 && i.price > 0);
    if (!clean.length) return flash('Add at least one line', 'Each line needs a description, quantity and price.', 'warning');
    update((s) => {
      let suppliers = s.suppliers;
      if (sid === '__new') {
        sid = uid();
        suppliers = [...suppliers, { id: sid, name: newSupplier.trim() || 'New supplier', terms: 15 }];
      }
      const bill: Bill = { id: uid(), number: number.trim() || `B-${String(s.bills.length + 1).padStart(4, '0')}`, supplierId: sid, date, dueDate, category, items: clean, payments: [] };
      return { ...s, suppliers, bills: [...s.bills, bill] };
    });
    flash('Bill saved', `${php2(total)} due ${dueDate}. We'll remind you before it's due.`);
    onDone();
  };

  return (
    <Card title="New bill" className="span-2">
      <form className="form" onSubmit={submit}>
        <div className="split">
          <Field label="Supplier">
            <select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); const v = state.suppliers.find((x) => x.id === e.target.value); setDueDate(addDays(date, v?.terms ?? 15)); }}>
              {state.suppliers.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              <option value="__new">+ Add new supplier</option>
            </select>
          </Field>
          {supplierId === '__new' ? <Field label="New supplier name"><input value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} required /></Field>
            : <Field label="Bill / invoice no."><input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="From the supplier's invoice" /></Field>}
        </div>
        <div className="split">
          <Field label="Bill date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Due date"><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        </div>
        <Field label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value)}>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</select>
        </Field>
        <div className="line-items">
          {items.map((it, i) => (
            <div key={i} className="line-item">
              <input aria-label="Description" placeholder="Item or service" value={it.description} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, description: e.target.value } : x)))} />
              <input aria-label="Quantity" type="number" min="0" value={it.qty} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, qty: Number(e.target.value) } : x)))} />
              <input aria-label="Price" type="number" min="0" step="0.01" value={it.price || ''} placeholder="Price" onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, price: Number(e.target.value) } : x)))} />
              <b>{php2(it.qty * it.price)}</b>
              <button type="button" className="icon-btn" aria-label="Remove line" onClick={() => setItems(items.length > 1 ? items.filter((_, k) => k !== i) : items)}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" className="btn ghost sm" onClick={() => setItems([...items, { description: '', qty: 1, price: 0 }])}><Plus size={14} /> Add line</button>
        </div>
        <div className="row-between"><span className="muted">Total</span><b className="big">{php2(total)}</b></div>
        <button className="btn lg">Save bill</button>
      </form>
    </Card>
  );
}

function Suppliers() {
  const { state, update, flash } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState('15');
  const t = today();
  return (
    <>
      <Card title="Your suppliers" className="span-2">
        {state.suppliers.length === 0 ? <Empty>No suppliers yet.</Empty> : (
          <ul className="list">
            {state.suppliers.map((v) => {
              const owed = state.bills.filter((b) => b.supplierId === v.id).reduce((a, b) => a + billBalance(b), 0);
              const late = state.bills.some((b) => b.supplierId === v.id && billStatus(b, t) === 'overdue');
              return (
                <li key={v.id} className="row-between">
                  <span><Truck size={16} className="ico" /> <b>{v.name}</b> <small className="muted">· {v.phone ?? 'no phone'} · {v.terms ?? 0}-day terms</small></span>
                  <span>{owed > 0 ? <><b>{php2(owed)}</b> {late && <Badge kind="critical">Overdue</Badge>}</> : <small className="muted">Nothing owed</small>}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Add supplier" className="span-2">
        <form className="form" onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          update((s) => ({ ...s, suppliers: [...s.suppliers, { id: uid(), name: name.trim(), phone: phone.trim() || undefined, terms: Number(terms) || 0 }] }));
          flash('Supplier added', name.trim());
          setName(''); setPhone('');
        }}>
          <div className="split">
            <Field label="Supplier name"><input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field label="Phone"><input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          </div>
          <Field label="Payment terms (days)"><input type="number" min="0" value={terms} onChange={(e) => setTerms(e.target.value)} /></Field>
          <button className="btn">Add supplier</button>
        </form>
      </Card>
    </>
  );
}
