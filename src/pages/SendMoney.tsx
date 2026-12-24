import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Landmark, Lock, Search, Send, ShieldCheck, Smartphone, UserRound } from 'lucide-react';
import { useStore, type NewAlert } from '../lib/store';
import { checkTransfer, type Detection } from '../lib/monitors';
import { php, timeAgo, uid } from '../lib/format';
import type { Transfer } from '../lib/types';
import { requirePin } from '../components/PinPrompt';
import { Badge, Card } from '../components/ui';
import { MorphButton, RollingNumber } from '../components/motion';

const STEPS = ['Recipient', 'Amount', 'Confirm'];
const CHANNELS = [
  { id: 'InstaPay', icon: Landmark, hint: 'Any bank, arrives in seconds' },
  { id: 'PESONet', icon: Landmark, hint: 'Bank to bank, same or next day' },
  { id: 'E-wallet', icon: Smartphone, hint: 'Mobile wallet number' },
];
const toAlerts = (ds: Detection[]): NewAlert[] => ds.map(({ severity, title, detail }) => ({ severity, title, detail }));
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

/** Send money in 3 steps: pick who, type how much, check and pay. Every send goes through the scam guard. */
export default function SendMoney() {
  const { state, update, notify } = useStore();
  const [step, setStepRaw] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const setStep = (n: number) => { setDir(n > step ? 'fwd' : 'back'); setStepRaw(n); window.scrollTo({ top: 0 }); };
  const [q, setQ] = useState('');
  const [recipient, setRecipient] = useState('');
  const [channel, setChannel] = useState('InstaPay');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [held, setHeld] = useState<{ tx: Transfer; detections: Detection[] } | null>(null);
  const [sent, setSent] = useState<Transfer | null>(null);
  const sentRef = useRef<Transfer | null>(null);

  const recent = useMemo(() => {
    const m = new Map<string, { name: string; last?: string; channel?: string }>();
    [...state.transfers].sort((a, b) => b.time.localeCompare(a.time)).forEach((t) => { if (!m.has(t.recipient)) m.set(t.recipient, { name: t.recipient, last: t.time, channel: t.channel }); });
    state.suppliers.forEach((s) => { if (!m.has(s.name)) m.set(s.name, { name: s.name }); });
    return [...m.values()];
  }, [state.transfers, state.suppliers]);
  const ql = q.trim().toLowerCase();
  const shown = recent.filter((r) => !ql || r.name.toLowerCase().includes(ql)).slice(0, 8);
  const isNew = q.trim().length > 1 && !recent.some((r) => r.name.toLowerCase() === ql);

  const n = Number(amount) || 0;
  const tooMuch = n > state.accountBalance;
  const tx = (): Transfer => ({ id: uid(), time: new Date().toISOString(), amount: n, recipient, channel });
  const preview = useMemo(() => (recipient && n > 0 ? checkTransfer({ id: 'preview', time: new Date().toISOString(), amount: n, recipient, channel }, { history: state.transfers, balanceBefore: state.accountBalance }) : []), [recipient, n, channel, state.transfers, state.accountBalance]);
  const risky = preview.some((d) => d.severity !== 'info');

  const pick = (name: string, ch?: string) => { setRecipient(name); if (ch) setChannel(ch); setStep(1); };
  const commit = (t: Transfer, ds: Detection[]) => {
    update((s) => ({ ...s, transfers: [...s.transfers, t], accountBalance: s.accountBalance - t.amount }));
    notify('transaction', ds.length ? toAlerts(ds) : [{ severity: 'info', title: 'Money sent', detail: `${php(t.amount)} to ${t.recipient} via ${t.channel}.` }]);
    sentRef.current = t;
  };
  const pay = async () => {
    if (!(n > 0) || tooMuch) return false;
    if (!(await requirePin('business', state.account.pinSalt, state.account.pinHash, `Enter your PIN to send ${php(n)}`, `To ${recipient} via ${channel}.`))) return false;
    const t = tx();
    const ds = checkTransfer(t, { history: state.transfers, balanceBefore: state.accountBalance });
    if (ds.some((d) => d.severity !== 'info')) { setHeld({ tx: t, detections: ds }); return false; }
    commit(t, ds);
    return true;
  };
  const restart = () => { sentRef.current = null; setSent(null); setHeld(null); setRecipient(''); setAmount(''); setNote(''); setQ(''); setStep(0); };

  if (sent) {
    return (
      <div className="send-page">
        <Card className="send-done">
          <span className="send-done-icon"><Check size={34} /></span>
          <h2>Sent!</h2>
          <p className="send-done-amt"><RollingNumber value={sent.amount} format={php} /></p>
          <p className="muted">to <b>{sent.recipient}</b> via {sent.channel}</p>
          <div className="send-balance"><small className="muted">Balance now</small><b className="money"><RollingNumber value={state.accountBalance} format={php} /></b></div>
          <div className="row center"><button className="btn ghost" onClick={restart}>Send again</button><a className="btn" href="#/dashboard">Back to Home</a></div>
        </Card>
      </div>
    );
  }

  return (
    <div className="send-page">
      <div className="send-head">
        {step > 0 ? <button className="icon-btn" onClick={() => setStep(step - 1)} aria-label="Back"><ArrowLeft size={18} /></button> : <a className="icon-btn" href="#/dashboard" aria-label="Back to Home"><ArrowLeft size={18} /></a>}
        <span className="send-head-gap" />
        <div className="send-balance mini"><small className="muted">Balance</small><b className="money"><RollingNumber value={state.accountBalance} format={php} /></b></div>
      </div>
      <ol className="stepper send-steps" aria-label="Send steps">
        {STEPS.map((s, i) => <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}><b>{i + 1}. {s}</b></li>)}
      </ol>

      <div key={step} className={`onb-slide ${dir}`}>
        {step === 0 && (
          <Card title="Who are you sending to?">
            <label className="act-search send-search"><Search size={16} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, supplier or account" aria-label="Search recipient" /></label>
            <ul className="send-people">
              {shown.map((r) => (
                <li key={r.name}><button className="send-person" onClick={() => pick(r.name, r.channel)}>
                  <span className="send-avatar">{initials(r.name)}</span>
                  <span><b>{r.name}</b><small className="muted">{r.last ? `Last sent ${timeAgo(r.last)} · ${r.channel}` : 'Supplier'}</small></span>
                </button></li>
              ))}
            </ul>
            {isNew && <button className="send-person new" onClick={() => pick(q.trim())}><span className="send-avatar"><UserRound size={18} /></span><span><b>Send to “{q.trim()}”</b><small className="muted">New recipient · the scam guard checks new names more carefully</small></span></button>}
            {!shown.length && !isNew && <p className="muted">Type a name to send to someone new.</p>}
          </Card>
        )}

        {step === 1 && (
          <Card title={`How much to ${recipient}?`}>
            <label className="send-amount">
              <span>₱</span>
              <input autoFocus inputMode="decimal" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" aria-label="Amount in pesos" />
            </label>
            <div className="chips send-quick">{[100, 500, 1000, 5000].map((v) => <button key={v} className="chip" onClick={() => setAmount(String(v))}>{php(v)}</button>)}</div>
            {tooMuch && <p className="note warn">You only have {php(state.accountBalance)}.</p>}
            <h4>Send through</h4>
            <div className="send-channels">
              {CHANNELS.map((c) => (
                <label key={c.id} className={`option-card ${channel === c.id ? 'on' : ''}`}>
                  <input type="radio" name="ch" checked={channel === c.id} onChange={() => setChannel(c.id)} />
                  <c.icon size={18} /><span><b>{c.id}</b><small>{c.hint}</small></span>
                </label>
              ))}
            </div>
            <label className="field"><span>Note (optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. payment for rice" maxLength={60} /></label>
            <button className="btn block lg" disabled={!(n > 0) || tooMuch} onClick={() => setStep(2)}>Next</button>
          </Card>
        )}

        {step === 2 && (
          <Card title="Check and pay">
            <dl className="send-summary">
              <div><dt>To</dt><dd><b>{recipient}</b></dd></div>
              <div><dt>Amount</dt><dd><b className="money">{php(n)}</b></dd></div>
              <div><dt>Through</dt><dd>{channel}</dd></div>
              {note && <div><dt>Note</dt><dd>{note}</dd></div>}
              <div><dt>Balance after</dt><dd><RollingNumber value={state.accountBalance - (sentRef.current ? 0 : n)} format={php} /></dd></div>
            </dl>
            {held ? (
              <div className="risk-panel risk-dangerous">
                <h3><Lock size={20} className="ico" aria-hidden /> Transfer on hold</h3>
                <ul className="flags">{held.detections.map((d) => <li key={d.rule}><Badge kind={d.severity} /> <b>{d.title}.</b> {d.detail}</li>)}</ul>
                <p className="note warn">Is someone on the phone telling you to do this? Hang up. Scammers pressure you to act fast.</p>
                <div className="row">
                  <button className="btn" onClick={() => { notify('transaction', [{ severity: 'info', title: 'Risky transfer cancelled', detail: `${php(held.tx.amount)} to ${held.tx.recipient} was stopped.` }]); restart(); }}>Cancel transfer</button>
                  <button className="btn ghost danger" onClick={() => { commit(held.tx, held.detections); setSent(held.tx); }}>I verified it — send anyway</button>
                </div>
              </div>
            ) : (
              <>
                <p className={`send-guard ${risky ? 'warn' : ''}`}><ShieldCheck size={16} /> {risky ? 'The scam guard will ask you to double-check this one.' : 'Scam guard checked: nothing unusual.'}</p>
                <MorphButton className="block lg send-btn" onAction={pay} onDone={() => setSent(sentRef.current)} doneLabel="Sent"><Send size={18} /> Send {php(n)}</MorphButton>
                <p className="fine center">Centimo will never ask for your OTP. Only send to people you know.</p>
              </>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
