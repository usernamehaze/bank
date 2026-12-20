import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import { php, today, uid } from '../lib/format';
import { nextInvoiceNumber } from '../lib/invoices';
import { addDaysISO } from '../lib/bank';

export type QuickKind = 'sell' | 'products' | 'utang' | 'bills';

const COPY: Record<QuickKind, { title: string; who?: string; whoPh?: string; item: string; itemPh: string; price: string; extra?: string; button: string }> = {
  sell: { title: 'Quick sale', item: 'What did you sell?', itemPh: 'e.g. 2 Coke 1.5L', price: 'Price (₱)', button: 'Save sale' },
  products: { title: 'Add a product', item: 'Product name', itemPh: 'e.g. Lucky Me Pancit Canton', price: 'Selling price (₱)', extra: 'How many in stock?', button: 'Add product' },
  utang: { title: 'Add utang', who: 'Who owes you?', whoPh: 'e.g. Aling Nena', item: 'What did they get?', itemPh: 'e.g. 1 kilo rice', price: 'How much (₱)', button: 'Save utang' },
  bills: { title: 'Add what I owe', who: 'Who do you owe?', whoPh: 'e.g. Supplier or person', item: 'For what?', itemPh: 'e.g. 1 case softdrinks', price: 'How much (₱)', button: 'Save' },
};

/** A small form at the top of each My store tab: name, item and price. Nothing else to fill in. */
export function QuickAdd({ kind }: { kind: QuickKind }) {
  const { state, update, flash } = useStore();
  const [who, setWho] = useState('');
  const [item, setItem] = useState('');
  const [price, setPrice] = useState('');
  const [extra, setExtra] = useState('');
  const c = COPY[kind];
  const names = kind === 'utang' ? state.customers.map((x) => x.name) : kind === 'bills' ? state.suppliers.map((x) => x.name) : kind === 'sell' ? state.products.map((p) => p.name) : [];

  const save = (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(price) * 100) / 100;
    const name = item.trim();
    const person = who.trim();
    if (!name) return flash('Type the item', 'Write what it is so you remember later.', 'warning');
    if (!(amount > 0)) return flash('Type the price', 'The price must be more than ₱0.', 'warning');
    if (c.who && !person) return flash('Type the name', c.who, 'warning');
    const d = today();

    if (kind === 'sell') {
      const prod = state.products.find((p) => p.name.toLowerCase() === name.toLowerCase());
      update((s) => ({
        ...s,
        products: prod ? s.products.map((p) => (p.id === prod.id ? { ...p, stock: Math.max(0, p.stock - 1) } : p)) : s.products,
        entries: [...s.entries, { id: uid(), date: d, type: 'sale', amount, category: 'Store sales', method: 'cash', note: name }],
      }));
      flash('Sale saved', `${name} · ${php(amount)}`);
    } else if (kind === 'products') {
      const stock = Math.max(0, Math.round(Number(extra) || 0));
      update((s) => ({
        ...s,
        products: [...s.products, { id: uid(), name, category: 'General', unit: 'pc', cost: 0, price: amount, stock, reorderLevel: 5 }],
      }));
      flash('Product added', `${name} · ${php(amount)}${stock ? ` · ${stock} in stock` : ''}`);
    } else if (kind === 'utang') {
      update((s) => {
        let cust = s.customers.find((x) => x.name.toLowerCase() === person.toLowerCase());
        const customers = cust ? s.customers : [...s.customers, (cust = { id: uid(), name: person })];
        return {
          ...s,
          customers,
          invoices: [...s.invoices, {
            id: uid(), number: nextInvoiceNumber(s.invoices, 'utang'), kind: 'utang', customerId: cust.id,
            date: d, dueDate: addDaysISO(d, 7), items: [{ description: name, qty: 1, price: amount }], payments: [],
          }],
        };
      });
      flash('Utang saved', `${person} owes ${php(amount)} for ${name}. Due in 7 days.`);
    } else {
      update((s) => {
        let sup = s.suppliers.find((x) => x.name.toLowerCase() === person.toLowerCase());
        const suppliers = sup ? s.suppliers : [...s.suppliers, (sup = { id: uid(), name: person })];
        return {
          ...s,
          suppliers,
          bills: [...s.bills, {
            id: uid(), number: `OWE-${String(s.bills.length + 1).padStart(4, '0')}`, supplierId: sup.id,
            date: d, dueDate: addDaysISO(d, sup.terms ?? 7), category: 'Inventory / restock',
            items: [{ description: name, qty: 1, price: amount }], payments: [],
          }],
        };
      });
      flash('Saved', `You owe ${person} ${php(amount)} for ${name}.`);
    }
    setWho(''); setItem(''); setPrice(''); setExtra('');
  };

  return (
    <form className="card quick-add" onSubmit={save} aria-label={c.title}>
      <b className="quick-title"><Plus size={16} /> {c.title}</b>
      <div className="quick-fields">
        {c.who && (
          <label><span>{c.who}</span>
            <input value={who} onChange={(e) => setWho(e.target.value)} placeholder={c.whoPh} list={`qa-${kind}`} autoComplete="off" />
          </label>
        )}
        <label><span>{c.item}</span>
          <input value={item} onChange={(e) => setItem(e.target.value)} placeholder={c.itemPh} list={kind === 'sell' ? `qa-${kind}` : undefined} autoComplete="off" />
        </label>
        <label className="qa-price"><span>{c.price}</span>
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" type="number" min="0" step="0.01" placeholder="0.00" />
        </label>
        {c.extra && (
          <label className="qa-price"><span>{c.extra}</span>
            <input value={extra} onChange={(e) => setExtra(e.target.value)} inputMode="numeric" type="number" min="0" step="1" placeholder="0" />
          </label>
        )}
        <button className="btn" type="submit">{c.button}</button>
      </div>
      {names.length > 0 && <datalist id={`qa-${kind}`}>{names.map((n) => <option key={n} value={n} />)}</datalist>}
    </form>
  );
}
