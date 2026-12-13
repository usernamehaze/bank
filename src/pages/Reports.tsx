import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { useStore } from '../lib/store';
import { balanceSheet, cashFlow, profitLoss } from '../lib/statements';
import { pct, php2, today } from '../lib/format';
import { Card } from '../components/ui';

type Period = 'month' | 'lastMonth' | 'quarter' | 'year' | 'last12';
type Statement = 'pl' | 'bs' | 'cf';

function periodRange(p: Period, t: string): { from: string; to: string; label: string } {
  const d = new Date(t + 'T00:00:00');
  const y = d.getFullYear();
  const m = d.getMonth();
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const fmt = (x: Date) => x.toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
  const span = (a: Date, b: Date, label: string) => ({ from: iso(a), to: iso(b), label: `${label} (${fmt(a)} – ${fmt(b)})` });
  switch (p) {
    case 'month': return span(new Date(y, m, 1, 12), new Date(y, m + 1, 0, 12), 'This month');
    case 'lastMonth': return span(new Date(y, m - 1, 1, 12), new Date(y, m, 0, 12), 'Last month');
    case 'quarter': { const qs = Math.floor(m / 3) * 3; return span(new Date(y, qs, 1, 12), new Date(y, qs + 3, 0, 12), 'This quarter'); }
    case 'year': return span(new Date(y, 0, 1, 12), new Date(y, 11, 31, 12), 'This year');
    case 'last12': return span(new Date(y, m - 11, 1, 12), new Date(y, m + 1, 0, 12), 'Last 12 months');
  }
}

const Row = ({ label, amount: raw, strong, indent, neg }: { label: string; amount: number; strong?: boolean; indent?: boolean; neg?: boolean }) => {
  const amount = raw + 0; // turn -0 into 0 so it never prints as "-₱0.00"
  return (
  <tr className={strong ? 'fs-strong' : ''}>
    <td className={indent ? 'fs-indent' : ''}>{label}</td>
    <td className={`num ${amount < 0 ? 'neg' : ''}`}>{neg && amount > 0 ? `(${php2(amount)})` : amount < 0 ? `(${php2(-amount)})` : php2(amount)}</td>
  </tr>
  );
};

export default function Reports() {
  const { state } = useStore();
  const [period, setPeriod] = useState<Period>('last12');
  const [stmt, setStmt] = useState<Statement>('pl');
  const r = periodRange(period, today());
  const pl = useMemo(() => profitLoss(state.entries, r.from, r.to), [state.entries, r.from, r.to]);
  const bs = useMemo(() => balanceSheet(state), [state]);
  const cf = useMemo(() => cashFlow(state, r.from, r.to), [state, r.from, r.to]);

  const title = { pl: 'Statement of Profit or Loss', bs: 'Statement of Financial Position (Balance Sheet)', cf: 'Statement of Cash Flows' }[stmt];
  const subtitle = stmt === 'bs' ? `As of ${new Date().toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}` : r.label;

  return (
    <div className="grid">
      <div className="span-2 report-controls no-print">
        <div className="tabs">
          {([['pl', 'Profit & Loss'], ['bs', 'Balance Sheet'], ['cf', 'Cash Flow']] as const).map(([k, l]) => <button key={k} className={stmt === k ? 'on' : ''} onClick={() => setStmt(k)}>{l}</button>)}
        </div>
        <div className="row">
          {stmt !== 'bs' && (
            <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Period">
              <option value="month">This month</option><option value="lastMonth">Last month</option><option value="quarter">This quarter</option><option value="year">This year</option><option value="last12">Last 12 months</option>
            </select>
          )}
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>
        </div>
      </div>

      <Card className="span-2 statement print-target">
        <header className="fs-head">
          <h2>{state.profile.businessName}</h2>
          <p>{state.profile.location}{state.tax.tin ? ` · TIN ${state.tax.tin}` : ''}</p>
          <h3>{title}</h3>
          <p className="muted">{subtitle}</p>
        </header>

        {stmt === 'pl' && (
          <table className="fs">
            <tbody>
              <tr className="fs-section"><td colSpan={2}>Revenue</td></tr>
              {pl.revenue.map((l) => <Row key={l.label} label={l.label} amount={l.amount} indent />)}
              <Row label="Total revenue" amount={pl.totalRevenue} strong />
              <Row label="Less: Cost of sales (inventory purchases)" amount={pl.costOfSales} neg />
              <Row label={`Gross profit (${pct(pl.grossMargin)})`} amount={pl.grossProfit} strong />
              <tr className="fs-section"><td colSpan={2}>Operating expenses</td></tr>
              {pl.expenses.map((l) => <Row key={l.label} label={l.label} amount={l.amount} indent />)}
              <Row label="Total operating expenses" amount={pl.totalExpenses} strong neg />
              <tr className="fs-total"><td>Net income ({pct(pl.netMargin)} margin)</td><td className={`num ${pl.netIncome < 0 ? 'neg' : ''}`}>{php2(pl.netIncome)}</td></tr>
            </tbody>
          </table>
        )}

        {stmt === 'bs' && (
          <table className="fs">
            <tbody>
              <tr className="fs-section"><td colSpan={2}>Assets</td></tr>
              {bs.assets.map((l) => <Row key={l.label} label={l.label} amount={l.amount} indent />)}
              <Row label="Total assets" amount={bs.totalAssets} strong />
              <tr className="fs-section"><td colSpan={2}>Liabilities</td></tr>
              {bs.liabilities.map((l) => <Row key={l.label} label={l.label} amount={l.amount} indent />)}
              <Row label="Total liabilities" amount={bs.totalLiabilities} strong />
              <tr className="fs-section"><td colSpan={2}>Owner’s equity</td></tr>
              <Row label="Owner’s capital & retained earnings" amount={bs.equity} indent />
              <tr className="fs-total"><td>Total liabilities & equity</td><td className="num">{php2(bs.totalLiabilities + bs.equity)}</td></tr>
            </tbody>
          </table>
        )}

        {stmt === 'cf' && (
          <table className="fs">
            <tbody>
              <tr className="fs-section"><td colSpan={2}>Operating activities</td></tr>
              <Row label="Cash received from customers" amount={cf.operatingIn} indent />
              <Row label="Cash paid for stock & expenses" amount={-cf.operatingOut} indent />
              <Row label="Net cash from operations" amount={cf.operating} strong />
              <tr className="fs-section"><td colSpan={2}>Investing activities</td></tr>
              <Row label="Equipment purchased" amount={cf.investing} indent />
              <Row label="Net cash from investing" amount={cf.investing} strong />
              <tr className="fs-section"><td colSpan={2}>Financing activities</td></tr>
              <Row label="Loan proceeds" amount={cf.financingIn} indent />
              <Row label="Loan repayments" amount={-cf.financingOut} indent />
              <Row label="Net cash from financing" amount={cf.financing} strong />
              <tr className="fs-total"><td>Net increase (decrease) in cash</td><td className={`num ${cf.netChange < 0 ? 'neg' : ''}`}>{php2(cf.netChange)}</td></tr>
            </tbody>
          </table>
        )}

        <p className="fs-note">Prepared from the business’s own records on a cash basis using Centimo, {today()}. Unaudited. {stmt === 'bs' ? 'Equity is the difference between assets and liabilities.' : ''}</p>
        <div className="fs-sign">
          <div><span /> {state.profile.owner}<br /><small>Owner / Proprietor</small></div>
        </div>
      </Card>
    </div>
  );
}
