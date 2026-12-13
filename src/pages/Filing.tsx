import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Camera, CheckCircle2, ClipboardCopy, ExternalLink, FileCheck2, Info, Printer, Wallet } from 'lucide-react';
import { useStore } from '../lib/store';
import { buildSchedule, compliance, figuresChanged, filingStatus, type FilingStatus, type ScheduledReturn } from '../lib/filing';
import { daysBetween } from '../lib/invoices';
import { thumbnail } from '../lib/ocr';
import { php2, pct, today } from '../lib/format';
import type { FilingRecord } from '../lib/types';
import { Badge, Card, Empty, Field, Stat } from '../components/ui';
import { go } from '../lib/nav';

const STATUS: Record<FilingStatus, { label: string; kind: 'neutral' | 'good' | 'info' | 'warning' | 'critical' }> = {
  upcoming: { label: 'Period not over', kind: 'neutral' },
  ready: { label: 'Ready to file', kind: 'info' },
  'due-soon': { label: 'Due soon', kind: 'warning' },
  overdue: { label: 'Overdue', kind: 'critical' },
  filed: { label: 'Filed · not paid', kind: 'warning' },
  paid: { label: 'Done', kind: 'good' },
};

export const PAY_CHANNELS = [
  'GCash (Bills Pay → Government → BIR)',
  'Maya (Bills → Government → BIR)',
  'LandBank Link.BizPortal',
  'DBP PayTax Online',
  'Bank online banking (Authorized Agent Bank)',
  'Over the counter (Authorized Agent Bank / RCO)',
];

const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });

export function useFilingSchedule() {
  const { state } = useStore();
  const t = today();
  const year = Number(t.slice(0, 4));
  return useMemo(() => {
    const firstYear = Math.min(year, ...state.entries.map((e) => Number(e.date.slice(0, 4))));
    const years = [year - 1, year].filter((y) => y >= firstYear);
    const schedule = years.flatMap((y) => buildSchedule(state.entries, state.tax, state.certificates, y));
    const rows = schedule.map((ret) => {
      const rec = state.filings.find((f) => f.key === ret.key);
      return { ret, rec, status: filingStatus(ret, rec, t), changed: figuresChanged(ret, rec) };
    });
    return { rows, comp: compliance(schedule, state.filings, t), t };
  }, [state.entries, state.tax, state.certificates, state.filings, t, year]);
}

export default function Filing() {
  const { state } = useStore();
  const { rows, comp, t } = useFilingSchedule();
  const actionable = rows.filter((r) => ['overdue', 'due-soon', 'ready', 'filed'].includes(r.status));
  const [openKey, setOpenKey] = useState<string | null>(actionable[0]?.ret.key ?? null);
  const [sheet, setSheet] = useState<null | 'filed' | 'paid'>(null);
  const open = rows.find((r) => r.ret.key === openKey);
  const next = rows.find((r) => r.status === 'upcoming');

  return (
    <div className="grid">
      <div className="note span-2">
        <Info size={16} style={{ verticalAlign: -3 }} /> Puhunan <b>prepares</b> your returns from your books. You still submit them yourself on the BIR's own system (eBIRForms) and pay through an authorized channel. Puhunan never asks for your BIR password. Check the figures, or have an accountant check them, before you file.
      </div>

      <div className="stats span-2">
        <Stat label="To do now" value={actionable.length} tone={rows.some((r) => r.status === 'overdue') ? 'bad' : actionable.length ? 'warn' : 'good'} sub={actionable.length ? 'returns need action' : 'nothing due'} />
        <Stat label="Filed on time" value={pct(comp.onTimeRate)} tone={comp.onTimeRate >= 0.99 ? 'good' : 'warn'} sub={`${comp.onTime} of ${comp.filed + comp.overdue} due so far`} />
        <Stat label="Next period ends" value={next ? fmtDate(next.ret.to) : '—'} sub={next ? `${next.ret.form} · due ${fmtDate(next.ret.dueDate)}` : undefined} />
        <Stat label="Tax setup" value={state.tax.vatRegistered ? 'VAT' : state.tax.incomeTaxOption === 'eight' ? '8% option' : 'Non-VAT'} sub={<a href="#/tax">Change in Tax Helper</a>} />
      </div>

      <Card title={<><FileCheck2 size={18} style={{ verticalAlign: -3 }} /> Your returns</>}>
        {rows.length === 0 ? <Empty>No returns yet. Add sales in Bookkeeping first.</Empty> : (
          <ul className="filing-list">
            {[...rows].reverse().map(({ ret, rec, status, changed }) => {
              const days = daysBetween(t, ret.dueDate);
              return (
                <li key={ret.key} className={openKey === ret.key ? 'on' : ''}>
                  <button onClick={() => setOpenKey(ret.key)}>
                    <div>
                      <b>{ret.form}</b> <span className="muted">· {ret.period}</span>
                      <br /><small className="muted">{ret.title}</small>
                    </div>
                    <div className="filing-right">
                      <Badge kind={STATUS[status].kind}>{STATUS[status].label}</Badge>
                      <small className="muted">
                        {rec?.filedAt ? `Filed ${fmtDate(rec.filedAt)}` : status === 'overdue' ? `${-days} days late` : status === 'upcoming' ? `Due ${fmtDate(ret.dueDate)}` : `Due in ${days} days`}
                      </small>
                      {changed && <small className="bad-text"><AlertTriangle size={12} /> Books changed</small>}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {open ? <ReturnDetail key={open.ret.key} ret={open.ret} rec={open.rec} status={open.status} changed={open.changed} onFiled={() => setSheet('filed')} onPaid={() => setSheet('paid')} /> : (
        <Card title="Prepared return"><Empty>Pick a return on the left.</Empty></Card>
      )}

      {open && sheet === 'filed' && <FiledSheet ret={open.ret} onClose={() => setSheet(null)} />}
      {open && sheet === 'paid' && open.rec && <PaidSheet rec={open.rec} onClose={() => setSheet(null)} />}
    </div>
  );
}

function ReturnDetail({ ret, rec, status, changed, onFiled, onPaid }: { ret: ScheduledReturn; rec?: FilingRecord; status: FilingStatus; changed: boolean; onFiled: () => void; onPaid: () => void }) {
  const { state, update, flash } = useStore();
  const copy = (label: string, n: number) => {
    navigator.clipboard?.writeText(n.toFixed(2)).catch(() => undefined);
    flash('Copied', `${label}: ${n.toFixed(2)}`, 'info');
  };
  const undo = () => update((s) => ({ ...s, filings: s.filings.filter((f) => f.key !== ret.key) }));
  const canFile = status !== 'upcoming' && !rec?.filedAt;

  return (
    <Card className="print-target" title={<>{ret.form} · {ret.period}</>} action={<button className="btn ghost sm no-print" onClick={() => window.print()}><Printer size={15} /> Print packet</button>}>
      <p className="muted">{ret.title} · covers {fmtDate(ret.from)} – {fmtDate(ret.to)} · due <b>{fmtDate(ret.dueDate)}</b></p>
      <p className="muted"><small>{state.profile.businessName} · {state.profile.owner} · TIN {state.tax.tin || '—'} · RDO {state.tax.rdo || '—'}</small></p>

      {status === 'upcoming' && <div className="note">This period ends {fmtDate(ret.to)}. Figures below are a <b>preview</b> and will change as you record more sales.</div>}
      {status === 'overdue' && (
        <div className="note warn"><AlertTriangle size={16} style={{ verticalAlign: -3 }} /> This return is past due. File it as soon as you can, even if no tax is due. Late filing can mean a surcharge, interest and a compromise penalty. Micro and small taxpayers get reduced penalties under the Ease of Paying Taxes (EOPT) Act.</div>
      )}
      {changed && rec && (
        <div className="note warn"><AlertTriangle size={16} style={{ verticalAlign: -3 }} /> Your books changed after you filed. You filed {php2(rec.payable)}, but your books now show {php2(ret.payable)}. You may need to file an <b>amended return</b>. Ask your RDO or an accountant.</div>
      )}
      {ret.nilReturn && status !== 'upcoming' && <div className="note">No sales this period. You still need to file a <b>nil return</b> by the deadline.</div>}

      <table className="figures">
        <tbody>
          {ret.lines.map((l) => (
            <tr key={l.label} className={l.strong ? 'strong' : ''}>
              <td>{l.label}</td>
              <td className="num">{php2(l.amount)}</td>
              <td className="no-print"><button className="icon-btn" title="Copy amount" aria-label={`Copy ${l.label}`} onClick={() => copy(l.label, Math.abs(l.amount))}><ClipboardCopy size={15} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>

      {rec?.filedAt ? (
        <div className="proof">
          <h4><CheckCircle2 size={16} style={{ verticalAlign: -3, color: 'var(--good)' }} /> Filed {fmtDate(rec.filedAt)}{rec.filingRef && <> · ref {rec.filingRef}</>}</h4>
          {rec.paidAt ? <p>Paid {php2(rec.amountPaid ?? rec.payable)} on {fmtDate(rec.paidAt)} via {rec.paymentChannel}{rec.paymentRef && <> · ref {rec.paymentRef}</>}</p>
            : rec.payable > 0 ? <p className="bad-text">Not yet paid: {php2(rec.payable)}</p> : <p className="muted">No payment needed.</p>}
          {rec.proof && <img src={rec.proof} alt="Filing confirmation" className="proof-img" />}
          <div className="row no-print">
            {!rec.paidAt && rec.payable > 0 && <button className="btn" onClick={onPaid}><Wallet size={16} /> Record payment</button>}
            <button className="btn ghost sm" onClick={undo}>Undo filed</button>
          </div>
        </div>
      ) : (
        <>
          <h4>How to file this return</h4>
          <ol className="howto">
            <li>Open <b>eBIRForms</b> (offline package or online) on a computer and choose <b>BIR Form {ret.form}</b>.</li>
            <li>Fill in your TIN, RDO code, name and the period: <b>{ret.period}</b>{ret.form === '1701Q' || ret.form === '1701' || ret.form === '1701A' ? <>, with tax rate <b>{state.tax.incomeTaxOption === 'eight' ? '8% on gross sales' : 'graduated rates'}</b></> : null}.</li>
            <li>Copy the amounts above into the matching lines. Use the <ClipboardCopy size={13} /> button next to each one.</li>
            <li>Click <b>Validate</b>, then <b>Final copy</b> and <b>Submit</b>. Save the confirmation email from the BIR.</li>
            {ret.payable > 0 ? <li>Pay <b>{php2(ret.payable)}</b> by {fmtDate(ret.dueDate)} through an authorized channel: {PAY_CHANNELS.slice(0, 4).join(', ')}, or your bank. Check the BIR website for the current list.</li> : <li>No payment is due. Filing is enough.</li>}
            <li>Come back here and tap <b>Mark as filed</b>. Attach a screenshot of the confirmation email.</li>
          </ol>
          <div className="row no-print">
            <button className="btn" disabled={!canFile} onClick={onFiled}><FileCheck2 size={16} /> Mark as filed</button>
            <a className="btn ghost" href="https://ebirforms.bir.gov.ph/" target="_blank" rel="noreferrer"><ExternalLink size={15} /> eBIRForms</a>
          </div>
        </>
      )}
      <p className="muted no-print"><small>Want a lender to see that you file on time? <a href="#/share" onClick={(e) => { e.preventDefault(); go('share'); }}>Share your filing history</a>.</small></p>
    </Card>
  );
}

function FiledSheet({ ret, onClose }: { ret: ScheduledReturn; onClose: () => void }) {
  const { update, flash } = useStore();
  const [date, setDate] = useState(today());
  const [ref, setRef] = useState('');
  const [proof, setProof] = useState<string | undefined>();

  const save = (e: FormEvent) => {
    e.preventDefault();
    const rec: FilingRecord = {
      key: ret.key, form: ret.form, period: ret.period, payable: Math.round(ret.payable * 100) / 100,
      lines: ret.lines.map(({ label, amount }) => ({ label, amount })), filedAt: date, filingRef: ref.trim() || undefined, proof,
    };
    update((s) => ({ ...s, filings: [...s.filings.filter((f) => f.key !== ret.key), rec] }));
    flash(`${ret.form} ${ret.period} marked as filed`, ret.payable > 0 ? `Next step: pay ${php2(ret.payable)}` : 'No payment needed. All done.', 'info');
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="sheet-grip" />
        <h3>Mark {ret.form} · {ret.period} as filed</h3>
        <p className="muted">We keep a copy of the figures you filed, so you can tell later if your books changed.</p>
        <div className="form">
          <div className="row">
            <Field label="Date filed"><input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Reference no. (optional)"><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="From the BIR confirmation email" /></Field>
          </div>
          <Field label="Proof (optional)" hint="Screenshot of the BIR confirmation email">
            <label className="btn ghost sm" style={{ width: 'fit-content' }}>
              <Camera size={15} /> {proof ? 'Change photo' : 'Add photo'}
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setProof(await thumbnail(f, 480)); }} />
            </label>
          </Field>
          {proof && <img src={proof} alt="Proof preview" className="proof-img" />}
          <div className="row"><button className="btn">Save</button><button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
        </div>
      </form>
    </div>
  );
}

function PaidSheet({ rec, onClose }: { rec: FilingRecord; onClose: () => void }) {
  const { update, flash } = useStore();
  const [date, setDate] = useState(today());
  const [channel, setChannel] = useState(PAY_CHANNELS[0]);
  const [ref, setRef] = useState('');
  const [amount, setAmount] = useState(rec.payable.toFixed(2));

  const save = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt) return;
    update((s) => ({
      ...s,
      filings: s.filings.map((f) => (f.key === rec.key ? { ...f, paidAt: date, paymentChannel: channel, paymentRef: ref.trim() || undefined, amountPaid: amt } : f)),
      entries: [...s.entries, { id: `tax-${rec.key}`, date, type: 'expense', amount: amt, category: rec.form.startsWith('1701') ? 'Income tax (BIR)' : 'Taxes & permits', method: channel.startsWith('Over') ? 'cash' : channel.startsWith('G') || channel.startsWith('Maya') ? 'ewallet' : 'bank', note: `BIR ${rec.form} ${rec.period}`, ref: ref.trim() || undefined }],
    }));
    flash('Payment recorded', `${rec.form} ${rec.period} is complete. Also added to your expenses.`, 'info');
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <div className="sheet-grip" />
        <h3>Record payment · {rec.form} {rec.period}</h3>
        <div className="form">
          <div className="row">
            <Field label="Amount paid (₱)"><input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Date paid"><input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          <Field label="Paid through"><select value={channel} onChange={(e) => setChannel(e.target.value)}>{PAY_CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Payment reference (optional)"><input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Transaction / confirmation no." /></Field>
          <div className="row"><button className="btn">Save payment</button><button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
        </div>
      </form>
    </div>
  );
}
