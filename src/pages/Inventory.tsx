import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, PackagePlus, Pencil } from 'lucide-react';
import { useStore } from '../lib/store';
import { daysOfStock, inventoryValue, isLowStock, itemPerformance, lowStock, margin, retailValue } from '../lib/inventory';
import { download, pct, php, toCSV, today, uid, cur } from '../lib/format';
import type { PayMethod, Product } from '../lib/types';
import { Badge, Card, Empty, Field, Stat } from '../components/ui';

const blank = { name: '', category: '', unit: 'pc', cost: '', price: '', stock: '', reorderLevel: '5' };

export default function Inventory() {
  const { state, update, flash } = useStore();
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [restock, setRestock] = useState<{ id: string; qty: string; cost: string; method: PayMethod } | null>(null);
  const [filter, setFilter] = useState<'all' | 'low'>('all');

  const low = lowStock(state.products);
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const perf = useMemo(() => itemPerformance(state.posSales, since), [state.posSales, since]);
  const cats = [...new Set(state.products.map((p) => p.category))];
  const rows = (filter === 'low' ? low : [...state.products].sort((a, b) => a.name.localeCompare(b.name)));

  const save = (e: FormEvent) => {
    e.preventDefault();
    const p: Omit<Product, 'id'> = {
      name: form.name.trim(), category: form.category.trim() || 'General', unit: form.unit.trim() || 'pc',
      cost: Number(form.cost) || 0, price: Number(form.price) || 0, stock: Number(form.stock) || 0, reorderLevel: Number(form.reorderLevel) || 0,
    };
    if (!p.name || p.price <= 0) return;
    if (p.price < p.cost) flash('Price is below cost', `You'd lose ${php(p.cost - p.price)} on each ${p.unit}.`, 'warning');
    update((s) => ({ ...s, products: editing ? s.products.map((x) => (x.id === editing ? { ...x, ...p } : x)) : [...s.products, { ...p, id: uid() }] }));
    setForm(blank);
    setEditing(null);
  };

  const edit = (p: Product) => {
    setEditing(p.id);
    setForm({ name: p.name, category: p.category, unit: p.unit, cost: String(p.cost), price: String(p.price), stock: String(p.stock), reorderLevel: String(p.reorderLevel) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const doRestock = (e: FormEvent) => {
    e.preventDefault();
    if (!restock) return;
    const qty = Number(restock.qty);
    const cost = Number(restock.cost);
    if (!qty || qty <= 0) return;
    const p = state.products.find((x) => x.id === restock.id)!;
    update((s) => ({
      ...s,
      products: s.products.map((x) => (x.id === p.id ? { ...x, stock: x.stock + qty, cost: cost > 0 ? cost : x.cost } : x)),
      entries: [...s.entries, { id: uid(), date: today(), type: 'expense', amount: qty * (cost > 0 ? cost : p.cost), category: 'Inventory / restock', method: restock.method, note: `Restock ${qty} ${p.unit} ${p.name}` }],
    }));
    flash('Restocked', `${qty} ${p.unit} of ${p.name} added and recorded as an expense.`);
    setRestock(null);
  };

  const exportCSV = () =>
    download(`puhunan-inventory-${today()}.csv`, toCSV(state.products.map((p) => ({ name: p.name, category: p.category, unit: p.unit, cost: p.cost, price: p.price, stock: p.stock, reorder_level: p.reorderLevel, stock_value: p.stock * p.cost }))));

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Products" value={state.products.length} sub={`${cats.length} categories`} />
        <Stat label="Stock value (cost)" value={php(inventoryValue(state.products))} />
        <Stat label="Stock value (selling)" value={php(retailValue(state.products))} sub={`Potential profit ${php(retailValue(state.products) - inventoryValue(state.products))}`} tone="good" />
        <Stat label="Low stock" value={low.length} tone={low.length ? 'warn' : 'good'} sub={low.length ? 'Time to restock' : 'All good'} />
      </div>

      {low.length > 0 && (
        <div className="banner banner-warn">
          <span className="banner-icon"><AlertTriangle /></span>
          <div><b>Ubos na! {low.length} product(s) running low</b><p>{low.slice(0, 5).map((p) => `${p.name} (${p.stock} left)`).join(' · ')}</p></div>
          <button className="btn" onClick={() => setFilter('low')}>Show low stock</button>
        </div>
      )}

      <Card title={editing ? 'Edit product' : <><PackagePlus size={18} style={{ verticalAlign: -3 }} /> Add product</>}>
        <form className="form" onSubmit={save}>
          <Field label="Product name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Canned sardines" /></Field>
          <div className="row">
            <Field label="Category"><input list="cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Canned goods" /></Field>
            <Field label="Unit"><input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="pc, pack, kg" /></Field>
          </div>
          <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
          <div className="row">
            <Field label={`Cost (${cur()})`}><input type="number" min="0" step="0.01" inputMode="decimal" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></Field>
            <Field label={`Selling price (${cur()})`}><input type="number" min="0" step="0.01" inputMode="decimal" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          </div>
          <div className="row">
            <Field label="In stock"><input type="number" step="1" inputMode="numeric" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></Field>
            <Field label="Alert when below"><input type="number" min="0" step="1" inputMode="numeric" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} /></Field>
          </div>
          {Number(form.price) > 0 && <small className="muted">Margin: {pct((Number(form.price) - Number(form.cost)) / Number(form.price))} · profit {php(Number(form.price) - Number(form.cost))} per {form.unit || 'pc'}</small>}
          <div className="row">
            <button className="btn">{editing ? 'Save changes' : 'Add product'}</button>
            {editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
          </div>
        </form>
      </Card>

      <Card title="Best sellers (30 days)">
        {perf.length === 0 ? <Empty>Sell with the Sell screen to see your best products.</Empty> : (
          <ul className="list">
            {perf.slice(0, 6).map((r, i) => (
              <li key={r.productId} className="row-between">
                <span><b>{i + 1}. {r.name}</b><br /><small className="muted">{r.qty} sold · {php(r.revenue)} sales</small></span>
                <b className="good-text">+{php(r.profit)}</b>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Stock list" className="span-2" action={
        <div className="row">
          <div className="seg"><button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All</button><button className={filter === 'low' ? 'on' : ''} onClick={() => setFilter('low')}>Low ({low.length})</button></div>
          <button className="btn ghost" onClick={exportCSV}>Export</button>
        </div>
      }>
        {rows.length === 0 ? <Empty>{filter === 'low' ? 'Nothing is low.' : 'No products yet.'}</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Product</th><th className="num">Cost</th><th className="num">Price</th><th className="num">Margin</th><th className="num">Stock</th><th>Lasts</th><th /></tr></thead>
              <tbody>
                {rows.map((p) => {
                  const days = daysOfStock(p, state.posSales);
                  return (
                    <tr key={p.id}>
                      <td><b>{p.name}</b><br /><small className="muted">{p.category}</small></td>
                      <td className="num">{php(p.cost)}</td>
                      <td className="num">{php(p.price)}</td>
                      <td className="num">{pct(margin(p))}</td>
                      <td className="num">{isLowStock(p) ? <Badge kind="warning">{p.stock} {p.unit}</Badge> : `${p.stock} ${p.unit}`}</td>
                      <td>{days === null ? <small className="muted">—</small> : <small className={days < 4 ? 'neg' : 'muted'}>~{Math.round(days)} days</small>}</td>
                      <td className="nowrap">
                        <button className="link" onClick={() => setRestock({ id: p.id, qty: '', cost: String(p.cost), method: 'cash' })}>Restock</button>
                        <button className="link" onClick={() => edit(p)} aria-label="Edit"><Pencil size={15} /></button>
                        <button className="link danger" onClick={() => { if (confirm(`Delete ${p.name}?`)) update((s) => ({ ...s, products: s.products.filter((x) => x.id !== p.id) })); }} aria-label="Delete">✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {restock && (
        <div className="sheet-backdrop" onClick={() => setRestock(null)}>
          <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={doRestock}>
            <div className="sheet-grip" />
            <h3>Restock {state.products.find((p) => p.id === restock.id)?.name}</h3>
            <div className="form" style={{ marginTop: '1rem' }}>
              <div className="row">
                <Field label="Quantity received"><input autoFocus type="number" min="1" inputMode="numeric" required value={restock.qty} onChange={(e) => setRestock({ ...restock, qty: e.target.value })} /></Field>
                <Field label={`Cost per unit (${cur()})`}><input type="number" min="0" step="0.01" inputMode="decimal" value={restock.cost} onChange={(e) => setRestock({ ...restock, cost: e.target.value })} /></Field>
              </div>
              <Field label="Paid via">
                <select value={restock.method} onChange={(e) => setRestock({ ...restock, method: e.target.value as PayMethod })}>
                  <option value="cash">Cash</option><option value="ewallet">E-wallet</option><option value="bank">Bank</option>
                </select>
              </Field>
              <p className="muted">Total cost {php((Number(restock.qty) || 0) * (Number(restock.cost) || 0))} will be saved as an expense in your books.</p>
              <div className="row"><button className="btn">Add stock</button><button type="button" className="btn ghost" onClick={() => setRestock(null)}>Cancel</button></div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
