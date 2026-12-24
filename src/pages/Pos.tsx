import { useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingCart, Trash2, UserPlus, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { cartTotal, stockProblems, type CartLine } from '../lib/inventory';
import { nextInvoiceNumber } from '../lib/invoices';
import { php, today, uid } from '../lib/format';
import type { Invoice, PayMethod, PosSale } from '../lib/types';
import { Card, Empty } from '../components/ui';
import { FlipList, MorphButton, RollingNumber } from '../components/motion';

type Method = PayMethod | 'utang';

const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function Pos() {
  const { state, update, flash } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<Method>('cash');
  const [tendered, setTendered] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [newCustomer, setNewCustomer] = useState('');
  const [cartOpen, setCartOpen] = useState(false);

  const cats = useMemo(() => ['All', ...new Set(state.products.map((p) => p.category))], [state.products]);
  const shown = state.products.filter((p) => (cat === 'All' || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase()));
  const total = cartTotal(cart);
  const count = cart.reduce((a, l) => a + l.qty, 0);
  const change = Number(tendered) - total;
  const problems = stockProblems(cart);

  const add = (id: string, delta = 1) =>
    setCart((c) => {
      const product = state.products.find((p) => p.id === id)!;
      const line = c.find((l) => l.product.id === id);
      if (!line) return delta > 0 ? [...c, { product, qty: delta }] : c;
      const qty = line.qty + delta;
      return qty <= 0 ? c.filter((l) => l.product.id !== id) : c.map((l) => (l.product.id === id ? { ...l, qty } : l));
    });

  const qtyIn = (id: string) => cart.find((l) => l.product.id === id)?.qty ?? 0;

  const checkout = () => {
    if (!cart.length) return false;
    if (method === 'utang' && !customerId && !newCustomer.trim()) {
      flash('Choose a customer', 'Utang needs a customer name so you can collect later.', 'warning');
      return false;
    }
    if (method === 'cash' && tendered && change < 0) {
      flash('Not enough cash', `Short by ${php(-change)}.`, 'warning');
      return false;
    }
    const now = new Date().toISOString();
    const saleId = uid();
    update((s) => {
      let customers = s.customers;
      let custId = customerId;
      if (method === 'utang' && !custId) {
        custId = uid();
        customers = [...customers, { id: custId, name: newCustomer.trim() }];
      }
      const sale: PosSale = {
        id: saleId, time: now, method,
        items: cart.map((l) => ({ productId: l.product.id, name: l.product.name, qty: l.qty, price: l.product.price, cost: l.product.cost })),
      };
      const products = s.products.map((p) => {
        const l = cart.find((x) => x.product.id === p.id);
        return l ? { ...p, stock: p.stock - l.qty } : p;
      });
      let invoices = s.invoices;
      let entries = s.entries;
      if (method === 'utang') {
        const inv: Invoice = {
          id: uid(), number: nextInvoiceNumber(s.invoices, 'utang'), kind: 'utang', customerId: custId, date: today(), dueDate: addDays(today(), 15),
          items: cart.map((l) => ({ description: l.product.name, qty: l.qty, price: l.product.price, productId: l.product.id })), payments: [],
        };
        invoices = [inv, ...invoices];
        sale.customerId = custId;
        sale.invoiceId = inv.id;
      } else {
        entries = [...entries, { id: uid(), date: today(), type: 'sale', amount: total, category: 'Store sales', method, note: `POS: ${count} item(s)`, ref: saleId }];
      }
      return { ...s, customers, products, invoices, entries, posSales: [...s.posSales, sale] };
    });
    const low = cart.filter((l) => l.product.stock - l.qty <= l.product.reorderLevel);
    flash(method === 'utang' ? 'Added to utang' : 'Sale recorded', `${php(total)}${method === 'cash' && tendered ? ` · Change ${php(change)}` : ''}`);
    if (low.length) flash('Low stock', low.map((l) => l.product.name).join(', '), 'warning');
    return true;
  };
  // After the check mark: empty the cart and close the phone sheet.
  const finish = () => {
    setCart([]);
    setTendered('');
    setNewCustomer('');
    setCustomerId('');
    setCartOpen(false);
  };

  const cartPanel = (
    <Card title={<><ShoppingCart size={18} style={{ verticalAlign: -3 }} /> Cart · {count} item(s)</>} className="pos-cart" action={cart.length > 0 && <button className="link danger" onClick={() => setCart([])}><Trash2 size={16} /> Clear</button>}>
      {cart.length === 0 ? <Empty>Tap products to add them.</Empty> : (
        <FlipList className="cart-lines">
          {cart.map((l) => (
            <li key={l.product.id}>
              <div><b>{l.product.name}</b><small className="muted">{php(l.product.price)} × {l.qty}</small></div>
              <div className="qty">
                <button onClick={() => add(l.product.id, -1)} aria-label="Less"><Minus size={14} /></button>
                <span>{l.qty}</span>
                <button onClick={() => add(l.product.id, 1)} aria-label="More"><Plus size={14} /></button>
              </div>
              <b className="num"><RollingNumber value={l.qty * l.product.price} format={php} /></b>
            </li>
          ))}
        </FlipList>
      )}
      {problems.length > 0 && <p className="note warn">Not enough stock recorded for: {problems.map((p) => p.product.name).join(', ')}. You can still sell; stock will go negative until you restock.</p>}
      <div className="cart-total"><span>Total</span><b className="money"><RollingNumber value={total} format={php} /></b></div>
      <div className="seg pay-methods">
        {(['cash', 'ewallet', 'bank', 'utang'] as Method[]).map((m) => (
          <button key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{{ cash: 'Cash', ewallet: 'E-wallet', bank: 'Bank', utang: 'Utang' }[m]}</button>
        ))}
      </div>
      {method === 'cash' && (
        <div className="cash-row">
          <input type="number" inputMode="decimal" placeholder="Cash received" value={tendered} onChange={(e) => setTendered(e.target.value)} />
          {[20, 50, 100, 500, 1000].filter((b) => b >= total).slice(0, 3).map((b) => <button key={b} className="chip" onClick={() => setTendered(String(b))}>{php(b)}</button>)}
          {tendered && <span className={change < 0 ? 'neg' : 'change'}>Change: <b className="money">{php(Math.max(0, change))}</b></span>}
        </div>
      )}
      {method === 'utang' && (
        <div className="form">
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">— New customer —</option>
            {state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {!customerId && <div className="row"><UserPlus size={18} className="muted" /><input placeholder="Customer name" value={newCustomer} onChange={(e) => setNewCustomer(e.target.value)} /></div>}
          <small className="muted">Due in 15 days. You'll find it under Invoices & Utang.</small>
        </div>
      )}
      <MorphButton className="block lg pay-btn" disabled={!cart.length} onAction={checkout} onDone={finish} doneLabel={method === 'utang' ? 'Saved as utang' : 'Paid'}>
        {method === 'utang' ? 'Save as utang' : <>Charge <RollingNumber value={total} format={php} /></>}
      </MorphButton>
    </Card>
  );

  return (
    <div className="pos">
      <div className="pos-products">
        <div className="pos-search">
          <Search size={18} />
          <input placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips scroll">
          {cats.map((c) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        {shown.length === 0 && <Empty>No products found. Add them in Inventory.</Empty>}
        <div className="product-grid">
          {shown.map((p) => (
            <button key={p.id} className={`product-tile ${p.stock <= p.reorderLevel ? 'low' : ''} ${qtyIn(p.id) ? 'in-cart' : ''}`} onClick={() => add(p.id)}>
              {qtyIn(p.id) > 0 && <span className="tile-qty">{qtyIn(p.id)}</span>}
              <span className="tile-name">{p.name}</span>
              <span className="tile-price">{php(p.price)}</span>
              <small className={p.stock <= p.reorderLevel ? 'neg' : 'muted'}>{p.stock} {p.unit} left</small>
            </button>
          ))}
        </div>
      </div>

      <div className="pos-side">{cartPanel}</div>

      {/* Mobile: sticky checkout bar + cart sheet */}
      {cart.length > 0 && !cartOpen && (
        <button className="pos-bar" onClick={() => setCartOpen(true)}>
          <span><ShoppingCart size={18} /> {count} item(s)</span>
          <b className="money"><RollingNumber value={total} format={php} /> →</b>
        </button>
      )}
      {cartOpen && (
        <div className="sheet-backdrop" onClick={() => setCartOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="row-between"><h3>Checkout</h3><button className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close"><X size={18} /></button></div>
            {cartPanel}
          </div>
        </div>
      )}
    </div>
  );
}
