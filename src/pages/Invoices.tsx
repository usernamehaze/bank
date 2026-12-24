import { useMemo, useRef, useState, type FormEvent } from 'react';
import { BellRing, Copy, FilePlus2, MessageSquare, Plus, Printer, QrCode as QrIcon, Share2, Trash2, Upload, Wallet, X } from 'lucide-react';
import { useStore } from '../lib/store';
import {
  aging, customerBalances, encodePayLink, invoiceBalance, invoicePaid, invoiceStatus, invoiceTotal, nextInvoiceNumber, payLinkData, reminderText,
  type InvoiceStatus, type ReminderLang,
} from '../lib/invoices';
import { monthKey, php, php2, today, uid, cur } from '../lib/format';
import type { Invoice, LineItem, PayMethod } from '../lib/types';
import { Badge, Card, Empty, Field, Stat } from '../components/ui';
import { FlipList, MorphButton, RollingNumber } from '../components/motion';
import { QrCode } from '../components/QrCode';

const STATUS_BADGE: Record<InvoiceStatus, ['good' | 'warning' | 'critical' | 'neutral', string]> = {
  paid: ['good', 'Paid'], partial: ['neutral', 'Partly paid'], overdue: ['critical', 'Overdue'], due: ['warning', 'Unpaid'], void: ['neutral', 'Void'],
};

const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const payLinkUrl = (token: string) => `${location.origin}${location.pathname}#/pay?d=${token}`;

export default function Invoices() {
  const { state, flash } = useStore();
  const [tab, setTab] = useState<'utang' | 'invoices' | 'new' | 'settings'>('utang');
  const [selected, setSelected] = useState<string | null>(null);
  const [remindFor, setRemindFor] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'open' | 'all' | 'paid'>('open');
  const t = today();

  const customer = (id: string) => state.customers.find((c) => c.id === id);
  const ag = aging(state.invoices, t);
  const balances = useMemo(() => customerBalances(state.customers, state.invoices, t), [state.customers, state.invoices, t]);
  const collectedThisMonth = state.invoices.flatMap((i) => i.payments).filter((p) => monthKey(p.date) === monthKey(t)).reduce((a, p) => a + p.amount, 0);
  const overdueCount = state.invoices.filter((i) => invoiceStatus(i, t) === 'overdue').length;
  const list = [...state.invoices]
    .filter((i) => statusFilter === 'all' || (statusFilter === 'paid' ? invoiceStatus(i, t) === 'paid' : invoiceBalance(i) > 0))
    .sort((a, b) => b.date.localeCompare(a.date));

  const inv = state.invoices.find((i) => i.id === selected);

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="To collect" value={php(ag.total)} sub={`${balances.length} customer(s) owe you`} tone={ag.total ? 'warn' : 'good'} />
        <Stat label="Overdue" value={php(ag.d1_30 + ag.d31_60 + ag.d60plus)} sub={`${overdueCount} invoice(s)`} tone={overdueCount ? 'bad' : 'good'} />
        <Stat label="Collected this month" value={php(collectedThisMonth)} tone="good" />
        <Stat label="60+ days late" value={php(ag.d60plus)} sub="Hardest to collect" tone={ag.d60plus ? 'bad' : undefined} />
      </div>

      {ag.total > 0 && (
        <Card title="Who owes how long (aging)" className="span-2">
          <div className="aging-bar">
            {([['Not yet due', ag.current, 'var(--accent)'], ['1–30 days late', ag.d1_30, 'color-mix(in srgb, var(--gold) 40%, var(--card))'], ['31–60 days', ag.d31_60, 'color-mix(in srgb, var(--gold) 70%, var(--card))'], ['60+ days', ag.d60plus, 'var(--gold)']] as const).map(([label, v, color]) =>
              v > 0 ? <i key={label} style={{ width: `${(v / ag.total) * 100}%`, background: color }} title={`${label}: ${php(v)}`} /> : null,
            )}
          </div>
          <div className="aging-legend">
            {([['Not yet due', ag.current, 'var(--accent)'], ['1–30 days late', ag.d1_30, 'color-mix(in srgb, var(--gold) 40%, var(--card))'], ['31–60 days', ag.d31_60, 'color-mix(in srgb, var(--gold) 70%, var(--card))'], ['60+ days', ag.d60plus, 'var(--gold)']] as const).map(([label, v, color]) => (
              <span key={label}><i style={{ background: color }} />{label} <b className="money">{php(v)}</b></span>
            ))}
          </div>
        </Card>
      )}

      <div className="tabs span-2" role="tablist">
        {([['utang', `Utang list (${balances.length})`], ['invoices', 'All invoices'], ['new', '+ New invoice'], ['settings', 'Payment details']] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'utang' && (
        <Card title="Customers who owe you" className="span-2">
          {balances.length === 0 ? <Empty>Walang utang! Nobody owes you money right now.</Empty> : (
            <FlipList className="utang-list">
              {balances.map((b) => {
                const open = state.invoices.filter((i) => i.customerId === b.customer.id && invoiceBalance(i) > 0).sort((x, y) => x.dueDate.localeCompare(y.dueDate));
                return (
                  <li key={b.customer.id}>
                    <div className="avatar">{b.customer.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
                    <div className="utang-main">
                      <b>{b.customer.name}</b>
                      <small className="muted">{b.openCount} open · {b.customer.phone ?? 'no phone'}</small>
                      {b.daysLate > 0 ? <Badge kind={b.daysLate > 30 ? 'critical' : 'warning'}>{b.daysLate} days late</Badge> : <Badge kind="neutral">Not yet due</Badge>}
                    </div>
                    <div className="utang-side">
                      <b className="big-num">{php(b.balance)}</b>
                      <div className="row">
                        <button className="btn ghost sm" onClick={() => setRemindFor(open[0].id)}><BellRing size={15} /> Remind</button>
                        <button className="btn sm" onClick={() => setPayFor(open[0].id)}><Wallet size={15} /> Paid</button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </FlipList>
          )}
        </Card>
      )}

      {tab === 'invoices' && (
        <>
          <Card title="Invoices" className={inv ? '' : 'span-2'} action={
            <div className="seg">{(['open', 'paid', 'all'] as const).map((f) => <button key={f} className={statusFilter === f ? 'on' : ''} onClick={() => setStatusFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}</div>
          }>
            {list.length === 0 ? <Empty>No invoices here.</Empty> : (
              <FlipList className="inv-list">
                {list.map((i) => {
                  const st = invoiceStatus(i, t);
                  return (
                    <li key={i.id} className={i.id === selected ? 'on' : ''} onClick={() => setSelected(i.id)}>
                      <div><b>{i.number}</b> <small className="muted">{i.kind === 'utang' ? 'Utang' : 'Invoice'}</small><br /><span>{customer(i.customerId)?.name ?? '—'}</span><br /><small className="muted">Due {i.dueDate}</small></div>
                      <div className="right"><b className="money">{php(invoiceBalance(i) || invoiceTotal(i))}</b><br /><Badge kind={STATUS_BADGE[st][0]}>{STATUS_BADGE[st][1]}</Badge></div>
                    </li>
                  );
                })}
              </FlipList>
            )}
          </Card>
          {inv && <InvoiceDetail inv={inv} onClose={() => setSelected(null)} onRemind={() => setRemindFor(inv.id)} onPay={() => setPayFor(inv.id)} />}
        </>
      )}

      {tab === 'new' && <NewInvoice onCreated={(id) => { setSelected(id); setTab('invoices'); setStatusFilter('open'); }} />}

      {tab === 'settings' && <PaymentSettingsCard />}

      {remindFor && <ReminderSheet invoiceId={remindFor} onClose={() => setRemindFor(null)} />}
      {payFor && (
        <PaymentSheet
          invoiceId={payFor}
          onClose={() => setPayFor(null)}
          onSaved={(amount) => {
            setPayFor(null);
            flash('Payment recorded', `${php(amount)} added to your books.`);
          }}
        />
      )}
    </div>
  );
}

function InvoiceDetail({ inv, onClose, onRemind, onPay }: { inv: Invoice; onClose: () => void; onRemind: () => void; onPay: () => void }) {
  const { state, update, flash } = useStore();
  const c = state.customers.find((x) => x.id === inv.customerId);
  const st = invoiceStatus(inv, today());
  const token = encodePayLink(payLinkData(inv, state.profile.businessName, c?.name ?? '', state.payment));
  const url = payLinkUrl(token);
  const balance = invoiceBalance(inv);

  const share = async () => {
    const text = `${state.profile.businessName} — ${inv.number}: ${php(balance)} due ${inv.dueDate}.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: inv.number, text, url });
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard?.writeText(url);
      flash('Link copied', 'Paste it in Messenger, Viber or SMS.');
    }
  };

  return (
    <Card title={`${inv.number} · ${c?.name ?? ''}`} action={<button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button>} className="invoice-card print-target">
      <div className="invoice-doc">
        <div className="row-between">
          <div><b>{state.profile.businessName}</b><br /><small className="muted">{state.profile.location}{state.tax.tin ? ` · TIN ${state.tax.tin}` : ''}</small></div>
          <Badge kind={STATUS_BADGE[st][0]}>{STATUS_BADGE[st][1]}</Badge>
        </div>
        <div className="inv-meta">
          <span><small className="muted">Bill to</small><br />{c?.name}</span>
          <span><small className="muted">Date</small><br />{inv.date}</span>
          <span><small className="muted">Due</small><br />{inv.dueDate}</span>
        </div>
        <table>
          <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Amount</th></tr></thead>
          <tbody>{inv.items.map((it, k) => <tr key={k}><td>{it.description}</td><td className="num">{it.qty}</td><td className="num">{php2(it.price)}</td><td className="num">{php2(it.qty * it.price)}</td></tr>)}</tbody>
          <tfoot>
            <tr><td colSpan={3}>Total</td><td className="num"><b>{php2(invoiceTotal(inv))}</b></td></tr>
            {invoicePaid(inv) > 0 && <tr><td colSpan={3}>Paid</td><td className="num">−{php2(invoicePaid(inv))}</td></tr>}
            <tr className="due-row"><td colSpan={3}>Balance due</td><td className="num"><b>{php2(balance)}</b></td></tr>
          </tfoot>
        </table>
        {inv.notes && <p className="muted">{inv.notes}</p>}
        {balance > 0 && (
          <div className="pay-box">
            <div>
              <b>How to pay</b>
              {state.payment.gcash && <p>GCash: {state.payment.gcash}</p>}
              {state.payment.maya && <p>Maya: {state.payment.maya}</p>}
              {state.payment.bank && <p>Bank: {state.payment.bank}</p>}
              {!state.payment.gcash && !state.payment.maya && !state.payment.bank && <p className="muted">Add your GCash / bank in Payment details.</p>}
            </div>
            {state.payment.qrImage ? <img src={state.payment.qrImage} alt="Store QR Ph code" className="qr" width={130} height={130} /> : <QrCode value={url} size={130} label="Scan to view invoice" />}
          </div>
        )}
        {inv.payments.length > 0 && (
          <><h4>Payments</h4><ul className="list">{inv.payments.map((p) => <li key={p.id} className="row-between"><span>{p.date} · {p.method}</span><b>{php2(p.amount)}</b></li>)}</ul></>
        )}
      </div>
      <div className="row wrap no-print">
        {balance > 0 && <button className="btn" onClick={onPay}><Wallet size={16} /> Record payment</button>}
        {balance > 0 && <button className="btn ghost" onClick={onRemind}><BellRing size={16} /> Remind</button>}
        {balance > 0 && <button className="btn ghost" onClick={share}><Share2 size={16} /> Share pay link</button>}
        <button className="btn ghost" onClick={() => window.print()}><Printer size={16} /> Print / PDF</button>
        {balance > 0 && !inv.voided && <button className="btn ghost danger" onClick={() => { if (confirm('Void this invoice? The balance will be cleared.')) update((s) => ({ ...s, invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, voided: true } : i)) })); }}><Trash2 size={16} /> Void</button>}
      </div>
      {balance > 0 && <p className="muted no-print"><QrIcon size={14} style={{ verticalAlign: -2 }} /> The pay link opens a page with the amount and your payment details. Share it only with your customer.</p>}
    </Card>
  );
}

function NewInvoice({ onCreated }: { onCreated: (id: string) => void }) {
  const { state, update } = useStore();
  const [kind, setKind] = useState<Invoice['kind']>('invoice');
  const [customerId, setCustomerId] = useState(state.customers[0]?.id ?? '');
  const [newCust, setNewCust] = useState({ name: '', phone: '' });
  const [date, setDate] = useState(today());
  const [terms, setTerms] = useState(15);
  const [items, setItems] = useState<LineItem[]>([{ description: '', qty: 1, price: 0 }]);
  const [notes, setNotes] = useState('');
  const total = items.reduce((a, i) => a + i.qty * i.price, 0);

  const setItem = (k: number, patch: Partial<LineItem>) => setItems((xs) => xs.map((x, i) => (i === k ? { ...x, ...patch } : x)));
  const pickProduct = (k: number, name: string) => {
    const p = state.products.find((x) => x.name === name);
    setItem(k, p ? { description: p.name, price: p.price, productId: p.id } : { description: name, productId: undefined });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = items.filter((i) => i.description.trim() && i.qty > 0 && i.price > 0);
    if (!clean.length) return;
    if (!customerId && !newCust.name.trim()) return;
    const id = uid();
    update((s) => {
      let custId = customerId;
      let customers = s.customers;
      if (!custId) {
        custId = uid();
        customers = [...customers, { id: custId, name: newCust.name.trim(), phone: newCust.phone.trim() || undefined }];
      }
      const inv: Invoice = { id, number: nextInvoiceNumber(s.invoices, kind), kind, customerId: custId, date, dueDate: addDays(date, terms), items: clean, payments: [], notes: notes.trim() || undefined };
      return { ...s, customers, invoices: [inv, ...s.invoices] };
    });
    onCreated(id);
  };

  return (
    <Card title={<><FilePlus2 size={18} style={{ verticalAlign: -3 }} /> New invoice</>} className="span-2">
      <form className="form" onSubmit={submit}>
        <div className="seg">
          <button type="button" className={kind === 'invoice' ? 'on' : ''} onClick={() => setKind('invoice')}>Invoice (orders, catering)</button>
          <button type="button" className={kind === 'utang' ? 'on' : ''} onClick={() => setKind('utang')}>Utang (store credit)</button>
        </div>
        <div className="row">
          <Field label="Customer">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="">+ New customer</option>
            </select>
          </Field>
          <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Due in">
            <select value={terms} onChange={(e) => setTerms(Number(e.target.value))}>{[0, 7, 15, 30, 60].map((d) => <option key={d} value={d}>{d === 0 ? 'Today' : `${d} days`}</option>)}</select>
          </Field>
        </div>
        {!customerId && (
          <div className="row">
            <Field label="Customer name"><input required value={newCust.name} onChange={(e) => setNewCust({ ...newCust, name: e.target.value })} /></Field>
            <Field label="Mobile (for reminders)"><input inputMode="tel" value={newCust.phone} onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })} placeholder="09xx xxx xxxx" /></Field>
          </div>
        )}
        <datalist id="product-names">{state.products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        <div className="line-items">
          {items.map((it, k) => (
            <div key={k} className="line-item">
              <input list="product-names" placeholder="Item or service" value={it.description} onChange={(e) => pickProduct(k, e.target.value)} aria-label="Item" />
              <input type="number" min="1" step="1" inputMode="numeric" value={it.qty} onChange={(e) => setItem(k, { qty: Number(e.target.value) })} aria-label="Quantity" />
              <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Price" value={it.price || ''} onChange={(e) => setItem(k, { price: Number(e.target.value) })} aria-label="Price" />
              <b className="num">{php(it.qty * it.price)}</b>
              <button type="button" className="link danger" onClick={() => setItems((xs) => (xs.length > 1 ? xs.filter((_, i) => i !== k) : xs))} aria-label="Remove line">✕</button>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setItems((xs) => [...xs, { description: '', qty: 1, price: 0 }])}><Plus size={16} /> Add line</button>
        </div>
        <Field label="Notes (optional)"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Delivery to Barangay Hall, 3pm" /></Field>
        <div className="row-between"><span className="muted">Total</span><b className="big">{php(total)}</b></div>
        <button className="btn lg">Create {kind === 'utang' ? 'utang' : 'invoice'}</button>
      </form>
    </Card>
  );
}

function PaymentSheet({ invoiceId, onClose, onSaved }: { invoiceId: string; onClose: () => void; onSaved: (amount: number) => void }) {
  const { state, update } = useStore();
  const inv = state.invoices.find((i) => i.id === invoiceId)!;
  const [amount, setAmount] = useState(String(invoiceBalance(inv)));
  const [method, setMethod] = useState<PayMethod>('cash');
  const [date, setDate] = useState(today());
  const c = state.customers.find((x) => x.id === inv.customerId);

  const saved = useRef(0);
  const save = () => {
    const a = Math.min(Number(amount), invoiceBalance(inv));
    if (!a || a <= 0) return false;
    update((s) => ({
      ...s,
      invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, payments: [...i.payments, { id: uid(), date, amount: a, method }] } : i)),
      entries: [...s.entries, { id: uid(), date, type: 'sale', amount: a, category: inv.kind === 'utang' ? 'Utang collections' : 'Invoice payments', method, note: `${inv.number} · ${c?.name ?? ''}`, ref: inv.id }],
    }));
    saved.current = a;
    return true;
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => e.preventDefault()}>
        <div className="sheet-grip" />
        <h3>Payment from {c?.name}</h3>
        <p className="muted">{inv.number} · balance <RollingNumber value={invoiceBalance(inv)} format={php2} /></p>
        <div className="form">
          <div className="row">
            <Field label={`Amount (${cur()})`}><input autoFocus type="number" min="1" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          <div className="seg">{(['cash', 'ewallet', 'bank'] as PayMethod[]).map((m) => <button type="button" key={m} className={method === m ? 'on' : ''} onClick={() => setMethod(m)}>{{ cash: 'Cash', ewallet: 'E-wallet', bank: 'Bank' }[m]}</button>)}</div>
          <div className="row"><MorphButton className="pay-btn" onAction={save} onDone={() => onSaved(saved.current)} doneLabel="Payment saved">Save payment</MorphButton><button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
        </div>
      </form>
    </div>
  );
}

function ReminderSheet({ invoiceId, onClose }: { invoiceId: string; onClose: () => void }) {
  const { state, flash } = useStore();
  const inv = state.invoices.find((i) => i.id === invoiceId)!;
  const c = state.customers.find((x) => x.id === inv.customerId);
  const [lang, setLang] = useState<ReminderLang>('hil');
  const payTo = state.payment.gcash ? `GCash ${state.payment.gcash}` : state.payment.maya ? `Maya ${state.payment.maya}` : undefined;
  const text = reminderText(lang, {
    customer: c?.name ?? '', business: state.profile.businessName, amount: invoiceBalance(inv), number: inv.number, dueDate: inv.dueDate, overdue: invoiceStatus(inv, today()) === 'overdue', payTo,
  });
  const phone = c?.phone?.replace(/[^\d+]/g, '');

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="row-between"><h3>Remind {c?.name}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        <div className="seg" style={{ margin: '0.8rem 0' }}>
          {([['hil', 'Hiligaynon'], ['tl', 'Tagalog'], ['en', 'English']] as const).map(([k, l]) => <button key={k} className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>{l}</button>)}
        </div>
        <textarea readOnly rows={5} value={text} />
        <p className="muted"><small>Reminders have no links on purpose, so customers won’t mistake them for scam texts.</small></p>
        <div className="row wrap">
          {phone && <a className="btn" href={`sms:${phone}?body=${encodeURIComponent(text)}`}><MessageSquare size={16} /> Send SMS</a>}
          <button className="btn ghost" onClick={async () => { await navigator.clipboard?.writeText(text); flash('Copied', 'Paste it in Messenger or Viber.'); }}><Copy size={16} /> Copy</button>
          {'share' in navigator && <button className="btn ghost" onClick={() => navigator.share({ text }).catch(() => undefined)}><Share2 size={16} /> Share</button>}
        </div>
      </div>
    </div>
  );
}

function PaymentSettingsCard() {
  const { state, update, flash } = useStore();
  const set = (patch: Partial<typeof state.payment>) => update((s) => ({ ...s, payment: { ...s.payment, ...patch } }));

  const upload = async (file?: File) => {
    if (!file) return;
    const bmp = await createImageBitmap(file);
    const size = Math.min(480, bmp.width, bmp.height);
    const c = document.createElement('canvas');
    const scale = size / Math.max(bmp.width, bmp.height);
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    set({ qrImage: c.toDataURL('image/png') });
    flash('QR code saved', 'It will appear on your invoices.');
  };

  return (
    <>
      <Card title="How customers pay you">
        <div className="form">
          <Field label="GCash number & name"><input value={state.payment.gcash ?? ''} onChange={(e) => set({ gcash: e.target.value })} placeholder="0917 xxx xxxx (Juan D.)" /></Field>
          <Field label="Maya number & name"><input value={state.payment.maya ?? ''} onChange={(e) => set({ maya: e.target.value })} placeholder="0918 xxx xxxx" /></Field>
          <Field label="Bank account"><input value={state.payment.bank ?? ''} onChange={(e) => set({ bank: e.target.value })} placeholder="Bank · account no. · account name" /></Field>
        </div>
      </Card>
      <Card title="Your QR Ph code">
        <p className="muted">Upload a screenshot of your store’s QR code from your e-wallet or bank app. It will be printed on invoices so customers can scan and pay.</p>
        {state.payment.qrImage && <img src={state.payment.qrImage} alt="Your QR code" className="qr" width={160} height={160} />}
        <div className="row">
          <label className="btn ghost"><Upload size={16} /> {state.payment.qrImage ? 'Replace' : 'Upload'} QR image<input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} /></label>
          {state.payment.qrImage && <button className="btn ghost danger" onClick={() => set({ qrImage: undefined })}>Remove</button>}
        </div>
        <p className="note warn">Protect your customers: tell them you will only ever ask them to pay to these exact accounts.</p>
      </Card>
    </>
  );
}
