import { AlertTriangle, CheckCircle2, Clock, Fingerprint, Info, ShieldCheck } from 'lucide-react';
import { analyzeSnapshot, SCOPES, type Snapshot } from '../lib/share';
import { monthLabel, moneyFormatters, pct } from '../lib/format';
import { jurisdictionOf } from '../lib/jurisdictions';
import { Badge, BarChart, Gauge } from './ui';

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
const STATUS_KIND: Record<string, 'good' | 'warning' | 'critical' | 'neutral' | 'info'> = { paid: 'good', filed: 'warning', overdue: 'critical', ready: 'info', 'due-soon': 'warning', upcoming: 'neutral' };
const STATUS_LABEL: Record<string, string> = { paid: 'Filed & paid', filed: 'Filed, unpaid', overdue: 'Not filed', ready: 'Ready', 'due-soon': 'Due soon', upcoming: 'Open' };

/** Read-only report a lender sees. Everything comes from the shared snapshot. */
export function LenderReport({ snap, fingerprint }: { snap: Snapshot; fingerprint: string }) {
  const signals = analyzeSnapshot(snap);
  const b = snap.business;
  // Format in the business's own currency, whatever the viewer's app is set to.
  const j = jurisdictionOf(b.country);
  const php = moneyFormatters(b.currency ?? j.currency, j.locale).m0;
  const notShared = SCOPES.filter((s) => !snap.scopes.includes(s.id));

  return (
    <div className="lender-report">
      <header className="lr-head">
        <div>
          <small className="muted">Business data shared with consent</small>
          <h2>{b.name}</h2>
          <p className="muted">{b.owner} · {b.type} · {b.location} · {b.monthsOperating} months operating{b.country && b.country !== 'PH' ? ` · ${j.name}` : ''}</p>
        </div>
        <div className="lr-meta">
          <span><ShieldCheck size={14} /> For <b>{snap.lender}</b></span>
          <span><Info size={14} /> Purpose: {snap.purpose || '—'}</span>
          <span><Clock size={14} /> Shared {fmt(snap.createdAt)} · expires {fmt(snap.expiresAt)}</span>
          <span className="fp"><Fingerprint size={14} /> {fingerprint}</span>
        </div>
      </header>
      <p className="note"><Fingerprint size={15} style={{ verticalAlign: -3 }} /> Ask the owner to read their fingerprint from the Centimo app. If it matches <b>{fingerprint}</b>, this is the exact report they shared. Figures are <b>self-reported bookkeeping</b>. Check them against bank or e-wallet statements and BIR filing confirmations before you decide.</p>

      {signals.length > 0 && (
        <section className="lr-section">
          <h3>Early-warning signals &amp; strengths</h3>
          <ul className="signals">
            {signals.map((s) => (
              <li key={s.title} className={`sig-${s.kind}`}>
                {s.kind === 'warning' ? <AlertTriangle size={17} /> : s.kind === 'positive' ? <CheckCircle2 size={17} /> : <Info size={17} />}
                <div><b>{s.title}</b><br /><small>{s.detail}</small></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="lr-grid">
        {snap.score && (
          <section className="lr-section">
            <h3>Centimo credit score</h3>
            <div className="lr-score">
              <Gauge value={snap.score.score} min={300} max={850} label={snap.score.grade} color="var(--gold)" />
              <div>
                <b>{snap.score.grade}</b>
                <p className="muted"><small>{snap.score.monthsOfRecords} months of records · avg sales {php(snap.score.avgMonthlySales)}/mo · avg net {php(snap.score.avgMonthlyNet)}/mo</small></p>
                <p><small>Affordable payment: <b className="money">{php(snap.score.affordableMonthlyPayment)}/mo</b> · suggested loan up to <b className="money">{php(snap.score.recommendedLoan)}</b></small></p>
              </div>
            </div>
            <table className="figures">
              <tbody>{snap.score.factors.map((f) => <tr key={f.label}><td>{f.label}<br /><small className="muted">{f.detail}</small></td><td className="num">{Math.round(f.score * f.weight)}/{f.weight}</td></tr>)}</tbody>
            </table>
          </section>
        )}

        {snap.statements && (
          <section className="lr-section">
            <h3>Financial statements</h3>
            <p className="muted"><small>Profit &amp; loss, {snap.statements.from} to {snap.statements.to} (cash basis)</small></p>
            <table className="figures">
              <tbody>
                <tr><td>Revenue</td><td className="num">{php(snap.statements.revenue)}</td></tr>
                <tr><td>Cost of sales</td><td className="num">{php(-snap.statements.costOfSales)}</td></tr>
                <tr><td>Gross profit</td><td className="num">{php(snap.statements.grossProfit)}</td></tr>
                <tr><td>Operating expenses</td><td className="num">{php(-snap.statements.expenses)}</td></tr>
                <tr className="strong"><td>Net income ({pct(snap.statements.netMargin)} margin)</td><td className="num">{php(snap.statements.netIncome)}</td></tr>
              </tbody>
            </table>
            <p className="muted"><small>Balance sheet as of {snap.statements.to}</small></p>
            <table className="figures">
              <tbody>
                {snap.statements.assets.filter((a) => a.amount).map((a) => <tr key={a.label}><td>{a.label}</td><td className="num">{php(a.amount)}</td></tr>)}
                <tr className="strong"><td>Total assets</td><td className="num">{php(snap.statements.totalAssets)}</td></tr>
                <tr><td>Total liabilities</td><td className="num">{php(snap.statements.totalLiabilities)}</td></tr>
                <tr className="strong"><td>Owner's equity</td><td className="num">{php(snap.statements.equity)}</td></tr>
              </tbody>
            </table>
          </section>
        )}

        {snap.sales && snap.sales.length > 0 && (
          <section className="lr-section">
            <h3>Monthly sales</h3>
            <BarChart
              format={php}
              data={snap.sales.map((m) => ({ label: monthLabel(m.month), values: [
                { name: 'Sales', value: m.sales, color: 'var(--gold)' },
                { name: 'Expenses', value: m.expenses, color: 'var(--accent)' },
              ] }))}
            />
            <p className="muted"><small>Latest month may be partial. Digital share: {pct(snap.sales.reduce((a, m) => a + m.digital, 0) / Math.max(1, snap.sales.reduce((a, m) => a + m.sales, 0)))} of sales.</small></p>
          </section>
        )}

        {snap.tax && (
          <section className="lr-section">
            <h3>Tax filing history</h3>
            <p><small>{snap.tax.vatRegistered ? 'VAT-registered' : 'Non-VAT'} · income tax option: {snap.tax.option === 'eight' ? '8% flat' : snap.tax.option === 'osd' ? 'graduated + OSD' : 'graduated + itemized'} · on-time rate <b>{pct(snap.tax.onTimeRate)}</b> ({snap.tax.onTime} on time, {snap.tax.late} late, {snap.tax.overdue} not filed)</small></p>
            {snap.tax.returns.length === 0 ? <p className="muted">No returns due yet.</p> : (
              <table className="figures">
                <tbody>
                  {snap.tax.returns.map((r) => (
                    <tr key={r.form + r.period}>
                      <td><b>{r.form}</b> {r.period}<br /><small className="muted">due {r.dueDate}{r.filedAt && ` · filed ${r.filedAt}`}{r.paidAt && ` · paid ${r.paidAt}`}</small></td>
                      <td className="num">{php(r.payable)}<br /><Badge kind={STATUS_KIND[r.status] ?? 'neutral'}>{STATUS_LABEL[r.status] ?? r.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!b.tinOnFile && <p className="muted"><small>No tax ID recorded in the app.</small></p>}
          </section>
        )}

        {snap.receivables && (
          <section className="lr-section">
            <h3>Receivables (utang) aging</h3>
            <table className="figures">
              <tbody>
                <tr><td>Not yet due</td><td className="num">{php(snap.receivables.current)}</td></tr>
                <tr><td>1–30 days late</td><td className="num">{php(snap.receivables.d1_30)}</td></tr>
                <tr><td>31–60 days late</td><td className="num">{php(snap.receivables.d31_60)}</td></tr>
                <tr><td>Over 60 days late</td><td className="num">{php(snap.receivables.d60plus)}</td></tr>
                <tr className="strong"><td>Total ({snap.receivables.openCount} open)</td><td className="num">{php(snap.receivables.total)}</td></tr>
              </tbody>
            </table>
          </section>
        )}

        {snap.inventory && (
          <section className="lr-section">
            <h3>Inventory</h3>
            <table className="figures">
              <tbody>
                <tr><td>Products tracked</td><td className="num">{snap.inventory.items}</td></tr>
                <tr><td>Stock value at cost</td><td className="num">{php(snap.inventory.costValue)}</td></tr>
                <tr><td>Stock value at selling price</td><td className="num">{php(snap.inventory.retailValue)}</td></tr>
                <tr><td>Items at or below reorder level</td><td className="num">{snap.inventory.lowStock}</td></tr>
              </tbody>
            </table>
          </section>
        )}
      </div>

      {snap.transactions && (
        <section className="lr-section">
          <h3>Transactions, last 90 days ({snap.transactions.length})</h3>
          <div className="table-wrap" style={{ maxHeight: 320, overflow: 'auto' }}>
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Method</th><th className="num">Amount</th></tr></thead>
              <tbody>{snap.transactions.slice().reverse().map(([d, t, a, c, m], i) => <tr key={i}><td>{d}</td><td>{t}</td><td>{c}</td><td>{m}</td><td className="num">{php(a)}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      {notShared.length > 0 && <p className="muted"><small>Not shared by the owner: {notShared.map((s) => s.label.toLowerCase()).join(', ')}.</small></p>}
    </div>
  );
}
