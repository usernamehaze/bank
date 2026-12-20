import { useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, FileText, Globe, Info, Lightbulb } from 'lucide-react';
import { useStore } from '../lib/store';
import { compareOptions, computeQuarter, quarterOf, upcomingDeadlines, VAT_THRESHOLD, type Quarter } from '../lib/tax';
import { daysBetween } from '../lib/invoices';
import { cur, pct, php, php2, today, uid } from '../lib/format';
import { CURRENCIES, FREQ_LABEL, isPH, JURISDICTIONS, jurisdictionOf, type Frequency, type IntlTax } from '../lib/jurisdictions';
import { buildIntlSchedule, intlSettings } from '../lib/filing';
import { go } from '../lib/nav';
import type { TaxSettings } from '../lib/types';
import { Badge, Card, Empty, Field, Progress, Stat } from '../components/ui';

export default function Tax() {
  const { state } = useStore();
  return isPH(state.tax.country) ? <PhTax /> : <IntlTaxPage />;
}

/** Which country's tax rules (and currency) the business follows. */
function CountryCard() {
  const { state, update } = useStore();
  const j = jurisdictionOf(state.tax.country);
  const setCountry = (code: string) => {
    const nj = jurisdictionOf(code);
    update((s) => ({ ...s, tax: { ...s.tax, country: code, currency: undefined, intl: nj.preset ? { ...nj.preset } : undefined } }));
  };
  return (
    <Card title={<><Globe size={18} style={{ verticalAlign: -3 }} /> Country &amp; currency</>}>
      <div className="form">
        <div className="row">
          <Field label="Where your business pays tax">
            <select value={j.code} onChange={(e) => setCountry(e.target.value)}>{JURISDICTIONS.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}</select>
          </Field>
          <Field label="Currency">
            <select value={state.tax.currency ?? j.currency} onChange={(e) => update((s) => ({ ...s, tax: { ...s.tax, currency: e.target.value === j.currency ? undefined : e.target.value } }))}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <p className="muted"><small>{isPH(j.code)
          ? 'Full BIR support: 1701Q, 2551Q, 2550Q, annual 1701/1701A, the 8% option and 2307 credits.'
          : `Returns are prepared for ${j.authority} from your books: ${j.preset?.salesTaxName ?? 'sales tax'} returns plus a yearly income tax estimate. Switching country keeps all your records.`}</small></p>
      </div>
    </Card>
  );
}

function IntlTaxPage() {
  const { state, update } = useStore();
  const j = jurisdictionOf(state.tax.country);
  const tx = intlSettings(state.tax);
  const t = today();
  const year = Number(t.slice(0, 4));
  const set = (patch: Partial<IntlTax>) => update((s) => ({ ...s, tax: { ...s.tax, intl: { ...intlSettings(s.tax), ...patch } } }));
  const schedule = useMemo(() => [...buildIntlSchedule(state.entries, state.tax, year), ...buildIntlSchedule(state.entries, state.tax, year + 1)], [state.entries, state.tax, year]);
  const current = schedule.find((r) => r.from <= t && t <= r.to && r.form !== 'Income tax return');
  const filed = (key: string) => Boolean(state.filings.find((f) => f.key === key)?.filedAt);
  const upcoming = schedule.filter((r) => r.to < t && !filed(r.key)).concat(schedule.filter((r) => r.to >= t)).slice(0, 5);
  const income = schedule.find((r) => r.key === `INCOME-${year}-Y`);
  const pctIn = (v: number) => Math.round(v * 10000) / 100;

  return (
    <div className="grid">
      <div className="note warn span-2"><Info size={16} style={{ verticalAlign: -3 }} /> These are <b>estimates</b> to help you plan. Registration thresholds, special schemes and due-date exceptions differ by country and change over time. Confirm with {j.authority} or a licensed accountant before filing.</div>

      <CountryCard />

      <Card title={`Your ${tx.salesTaxName} setup`}>
        <div className="form">
          <div className="row">
            <Field label="Tax name"><input value={tx.salesTaxName} onChange={(e) => set({ salesTaxName: e.target.value || 'VAT' })} /></Field>
            <Field label={`Tax ID (${j.authority})`}><input value={state.tax.tin ?? ''} onChange={(e) => update((s) => ({ ...s, tax: { ...s.tax, tin: e.target.value } }))} /></Field>
          </div>
          <Field label="Registration">
            <div className="seg">
              <button type="button" className={tx.registered ? 'on' : ''} onClick={() => set({ registered: true })}>Registered for {tx.salesTaxName}</button>
              <button type="button" className={!tx.registered ? 'on' : ''} onClick={() => set({ registered: false })}>Not registered</button>
            </div>
          </Field>
          {tx.registered && (
            <>
              <div className="row">
                <Field label="Rate (%)"><input type="number" min="0" max="50" step="0.1" value={pctIn(tx.rate)} onChange={(e) => set({ rate: Number(e.target.value) / 100 })} /></Field>
                <Field label="Filing period"><select value={tx.frequency} onChange={(e) => set({ frequency: e.target.value as Frequency })}>{(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => <option key={f} value={f}>{FREQ_LABEL[f]}</option>)}</select></Field>
              </div>
              <div className="row">
                <Field label="Due (months after)"><input type="number" min="0" max="12" value={tx.dueMonthsAfter} onChange={(e) => set({ dueMonthsAfter: Number(e.target.value) })} /></Field>
                <Field label="Due day" hint="31 = month end"><input type="number" min="1" max="31" value={tx.dueDay} onChange={(e) => set({ dueDay: Number(e.target.value) })} /></Field>
              </div>
              <label className="check-row"><input type="checkbox" checked={tx.pricesIncludeTax} onChange={(e) => set({ pricesIncludeTax: e.target.checked })} /> My recorded sales already include {tx.salesTaxName}</label>
            </>
          )}
          {j.dueNote && <p className="muted"><small>{j.dueNote}</small></p>}
        </div>
      </Card>

      <Card title="Income tax estimate">
        <p className="muted">Income tax depends on whether you're a sole trader or a company, and on allowances and brackets. Enter your expected <b>average rate on profit</b> to plan ahead.</p>
        <div className="form">
          <div className="row">
            <Field label="Rate on profit (%)" hint="0 = off"><input type="number" min="0" max="60" step="0.5" value={pctIn(tx.incomeTaxRate)} onChange={(e) => set({ incomeTaxRate: Number(e.target.value) / 100 })} /></Field>
            <Field label="Due (months after)"><input type="number" min="1" max="12" value={tx.annualDueMonthsAfter} onChange={(e) => set({ annualDueMonthsAfter: Number(e.target.value) })} /></Field>
            <Field label="Due day"><input type="number" min="1" max="31" value={tx.annualDueDay} onChange={(e) => set({ annualDueDay: Number(e.target.value) })} /></Field>
          </div>
        </div>
        {income ? (
          <div className="stats">
            <Stat label={`Taxable profit ${year} (so far)`} value={php(income.lines[2].amount)} />
            <Stat label="Estimated income tax" value={php(income.payable)} tone={income.payable ? 'warn' : undefined} sub={`Return due ${income.dueDate}`} />
          </div>
        ) : <Empty>Set a rate to see your yearly estimate.</Empty>}
      </Card>

      <Card title={<><CalendarClock size={18} style={{ verticalAlign: -3 }} /> Current period &amp; deadlines</>} className="span-2" action={<button className="link" onClick={() => go('filing')}>Open Filing Center →</button>}>
        {current ? (
          <div className="tax-form">
            <div className="row-between"><b><FileText size={16} style={{ verticalAlign: -3 }} /> {current.form} · {current.period} (so far)</b><b>{php2(current.payable)}</b></div>
            <table><tbody>{current.lines.map((l) => <tr key={l.label} className={l.strong ? 'due-row' : ''}><td>{l.label}</td><td className="num">{php2(l.amount)}</td></tr>)}</tbody></table>
          </div>
        ) : <p className="muted">{tx.registered ? 'No open period.' : `Not registered for ${tx.salesTaxName}, so there are no ${tx.salesTaxName} returns to prepare.`}</p>}
        <ul className="deadlines">
          {upcoming.map((d) => {
            const days = daysBetween(t, d.dueDate);
            return (
              <li key={d.key}>
                <div className="dl-date"><b>{new Date(d.dueDate + 'T00:00:00').getDate()}</b><small>{new Date(d.dueDate + 'T00:00:00').toLocaleDateString('en', { month: 'short' })}</small></div>
                <div><b>{d.form}</b> <span className="muted">· {d.period}</span><br /><Badge kind={days < 0 ? 'critical' : days <= 7 ? 'critical' : days <= 30 ? 'warning' : 'neutral'}>{days < 0 ? `${-days} days late` : days === 0 ? 'Today' : `in ${days} days`}</Badge></div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

const OPTION_LABEL: Record<TaxSettings['incomeTaxOption'], string> = {
  eight: '8% flat rate',
  osd: 'Graduated + OSD (40% deduction)',
  itemized: 'Graduated + itemized expenses',
};

function PhTax() {
  const { state, update } = useStore();
  const t = today();
  const now = quarterOf(t);
  const [year, setYear] = useState(now.year);
  const [q, setQ] = useState<Quarter>(now.q);
  const [cert, setCert] = useState({ payor: '', income: '', taxWithheld: '', date: t });

  const res = useMemo(() => computeQuarter(state.entries, state.tax, state.certificates, year, q), [state.entries, state.tax, state.certificates, year, q]);
  const upcoming = upcomingDeadlines(t, state.tax, 6);
  const setTax = (patch: Partial<TaxSettings>) => update((s) => ({ ...s, tax: { ...s.tax, ...patch } }));

  // Annualise year-to-date numbers to compare options fairly.
  const ytdExpenses = state.entries.filter((e) => e.type === 'expense' && e.date.startsWith(String(year)) && e.category !== 'Loan payment').reduce((a, e) => a + e.amount, 0);
  const monthsElapsed = year === now.year ? Number(t.slice(5, 7)) : 12;
  const ytdSales = state.entries.filter((e) => e.type === 'sale' && e.date.startsWith(String(year))).reduce((a, e) => a + e.amount, 0);
  const annualGross = (ytdSales / monthsElapsed) * 12;
  const options = compareOptions(annualGross, (ytdExpenses / monthsElapsed) * 12);
  const best = (Object.entries(options) as [TaxSettings['incomeTaxOption'], number][]).sort((a, b) => a[1] - b[1])[0][0];

  const addCert = (e: FormEvent) => {
    e.preventDefault();
    const taxWithheld = Number(cert.taxWithheld);
    if (!cert.payor.trim() || !taxWithheld) return;
    update((s) => ({ ...s, certificates: [...s.certificates, { id: uid(), date: cert.date, payor: cert.payor.trim(), income: Number(cert.income) || 0, taxWithheld }] }));
    setCert({ payor: '', income: '', taxWithheld: '', date: t });
  };

  const totalDue = res.incomeTaxDue + res.percentageTax + res.vatPayable;

  return (
    <div className="grid">
      <div className="note warn span-2"><Info size={16} style={{ verticalAlign: -3 }} /> These are <b>estimates</b> to help you plan and prepare. Tax rules and forms change. Confirm amounts with the BIR (eBIRForms / eFPS) or a licensed accountant before filing.</div>

      <CountryCard />

      <Card title={<><CalendarClock size={18} style={{ verticalAlign: -3 }} /> Upcoming deadlines</>}>
        <ul className="deadlines">
          {upcoming.map((d) => {
            const days = daysBetween(t, d.date);
            return (
              <li key={d.date + d.form}>
                <div className="dl-date"><b>{new Date(d.date + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric' })}</b><small>{new Date(d.date + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short' })}</small></div>
                <div><b>{d.form}</b> <span className="muted">· {d.title}</span><br /><Badge kind={days <= 7 ? 'critical' : days <= 30 ? 'warning' : 'neutral'}>{days === 0 ? 'Today' : `in ${days} days`}</Badge></div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title="Your tax setup">
        <div className="form">
          <div className="row">
            <Field label="TIN (tax ID)"><input value={state.tax.tin ?? ''} onChange={(e) => setTax({ tin: e.target.value })} placeholder="000-000-000-000" /></Field>
            <Field label="RDO code"><input value={state.tax.rdo ?? ''} onChange={(e) => setTax({ rdo: e.target.value })} placeholder="e.g. 074" /></Field>
          </div>
          <Field label="Registration">
            <div className="seg">
              <button type="button" className={!state.tax.vatRegistered ? 'on' : ''} onClick={() => setTax({ vatRegistered: false })}>Non-VAT</button>
              <button type="button" className={state.tax.vatRegistered ? 'on' : ''} onClick={() => setTax({ vatRegistered: true })}>VAT-registered</button>
            </div>
          </Field>
          <Field label="Income tax option" hint="Chosen once a year, usually on your first quarterly return.">
            <select value={state.tax.incomeTaxOption} onChange={(e) => setTax({ incomeTaxOption: e.target.value as TaxSettings['incomeTaxOption'] })}>
              {(Object.keys(OPTION_LABEL) as TaxSettings['incomeTaxOption'][]).map((k) => <option key={k} value={k} disabled={k === 'eight' && state.tax.vatRegistered}>{OPTION_LABEL[k]}</option>)}
            </select>
          </Field>
          {!state.tax.vatRegistered && (
            <div>
              <div className="row-between"><small className="muted">Sales this year vs ₱3M VAT threshold</small><small>{pct(res.ytdGross / VAT_THRESHOLD)}</small></div>
              <Progress value={res.ytdGross / VAT_THRESHOLD} tone={res.ytdGross > VAT_THRESHOLD * 0.8 ? 'warn' : 'good'} />
            </div>
          )}
        </div>
      </Card>

      <Card title="Quarterly estimate" className="span-2" action={
        <div className="row">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">{[now.year - 1, now.year].map((y) => <option key={y}>{y}</option>)}</select>
          <div className="seg">{([1, 2, 3, 4] as Quarter[]).map((n) => <button key={n} className={q === n ? 'on' : ''} onClick={() => setQ(n)}>Q{n}</button>)}</div>
        </div>
      }>
        <p className="muted">{res.from} to {res.to} · using <b>{OPTION_LABEL[res.optionUsed]}</b></p>
        <div className="stats">
          <Stat label="Gross sales (quarter)" value={php(res.grossSales)} />
          <Stat label="Expenses (quarter)" value={php(res.expenses)} />
          <Stat label="Estimated total to pay" value={php(totalDue)} tone={totalDue ? 'warn' : 'good'} />
        </div>
        <div className="tax-forms">
          <div className="tax-form">
            <div className="row-between"><b><FileText size={16} style={{ verticalAlign: -3 }} /> {q === 4 ? `${res.optionUsed === 'eight' ? '1701A' : '1701'} · Annual return (covers Q4)` : '1701Q · Quarterly income tax'}</b><b>{php2(res.incomeTaxDue)}</b></div>
            <table>
              <tbody>
                <tr><td>Gross sales, Jan–{res.to.slice(5, 7) === '03' ? 'Mar' : res.to.slice(5, 7) === '06' ? 'Jun' : res.to.slice(5, 7) === '09' ? 'Sep' : 'Dec'} (year to date)</td><td className="num">{php2(res.ytdGross)}</td></tr>
                <tr><td>{res.optionUsed === 'eight' ? 'Less ₱250,000 exemption → taxable' : res.optionUsed === 'osd' ? 'Taxable (60% of sales after OSD)' : 'Taxable (sales less expenses)'}</td><td className="num">{php2(res.ytdTaxable)}</td></tr>
                <tr><td>Income tax, year to date ({res.optionUsed === 'eight' ? '8%' : 'graduated rates'})</td><td className="num">{php2(res.ytdIncomeTax)}</td></tr>
                {q > 1 && <tr><td>Less: due in earlier quarters</td><td className="num">−{php2(res.priorQuartersTax)}</td></tr>}
                {res.credits2307 > 0 && <tr><td>Less: tax withheld by customers (2307)</td><td className="num">−{php2(res.credits2307)}</td></tr>}
                <tr className="due-row"><td>Estimated payable</td><td className="num">{php2(res.incomeTaxDue)}</td></tr>
              </tbody>
            </table>
          </div>
          {!state.tax.vatRegistered && (
            <div className="tax-form">
              <div className="row-between"><b><FileText size={16} style={{ verticalAlign: -3 }} /> 2551Q · Percentage tax</b><b>{php2(res.percentageTax)}</b></div>
              {res.optionUsed === 'eight' ? <p className="muted">Not required: the 8% option already covers percentage tax.</p> : <p className="muted">3% × {php2(res.grossSales)} quarterly gross sales.</p>}
            </div>
          )}
          {state.tax.vatRegistered && (
            <div className="tax-form">
              <div className="row-between"><b><FileText size={16} style={{ verticalAlign: -3 }} /> 2550Q · VAT return</b><b>{php2(res.vatPayable)}</b></div>
              <table><tbody>
                <tr><td>Output VAT (12/112 of sales)</td><td className="num">{php2(res.outputVat)}</td></tr>
                <tr><td>Less input VAT (from scanned supplier receipts)</td><td className="num">−{php2(res.inputVat)}</td></tr>
              </tbody></table>
            </div>
          )}
        </div>
        {q === 4 && <p className="note">There is no Q4 quarterly return: October–December is settled in the annual income tax return, due April 15 of next year.</p>}
        {res.notes.map((n) => <p key={n} className="note">{n}</p>)}
      </Card>

      <Card title="Which income tax option saves you more?">
        <p className="muted">Projected for {year}, based on {php(annualGross)} yearly sales (estimated from this year’s records).</p>
        {(Object.entries(options) as [TaxSettings['incomeTaxOption'], number][]).map(([k, v]) => (
          <div key={k} className={`option-row ${k === best ? 'best' : ''}`}>
            <span>{OPTION_LABEL[k]}{k !== 'eight' && <small className="muted"> + 3% percentage tax</small>}</span>
            <b className="money">{php(v)}</b>
            {k === best && <Badge kind="good">Lowest</Badge>}
          </div>
        ))}
        {best !== state.tax.incomeTaxOption && <p className="note"><Lightbulb size={15} className="ico" aria-hidden /> Based on your records, <b>{OPTION_LABEL[best]}</b> could save about {php(options[state.tax.incomeTaxOption] - options[best])} a year. Ask your accountant before switching.</p>}
      </Card>

      <Card title="Taxes withheld by your customers (BIR 2307)">
        <p className="muted">Some customers (companies, government offices) withhold 1–2% when they pay you and give you a Form 2307. Record it here — it reduces your income tax.</p>
        {state.certificates.length === 0 ? <Empty>No 2307 certificates yet.</Empty> : (
          <ul className="list">
            {state.certificates.map((c) => (
              <li key={c.id} className="row-between">
                <span>{c.payor}<br /><small className="muted">{c.date} · on {php(c.income)} income</small></span>
                <span><b>{php2(c.taxWithheld)}</b> <button className="link danger" onClick={() => update((s) => ({ ...s, certificates: s.certificates.filter((x) => x.id !== c.id) }))} aria-label="Delete">✕</button></span>
              </li>
            ))}
          </ul>
        )}
        <form className="form" onSubmit={addCert} style={{ marginTop: '0.75rem' }}>
          <Field label="Customer (payor)"><input value={cert.payor} onChange={(e) => setCert({ ...cert, payor: e.target.value })} /></Field>
          <div className="row">
            <Field label={`Income paid (${cur()})`}><input type="number" min="0" inputMode="decimal" value={cert.income} onChange={(e) => setCert({ ...cert, income: e.target.value })} /></Field>
            <Field label={`Tax withheld (${cur()})`}><input type="number" min="0" step="0.01" inputMode="decimal" value={cert.taxWithheld} onChange={(e) => setCert({ ...cert, taxWithheld: e.target.value })} /></Field>
            <Field label="Date"><input type="date" value={cert.date} onChange={(e) => setCert({ ...cert, date: e.target.value })} /></Field>
          </div>
          <button className="btn ghost">Add 2307</button>
        </form>
      </Card>
    </div>
  );
}
