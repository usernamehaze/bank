import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { requirePin } from '../components/PinPrompt';
import { Bell, MessageSquareWarning, Link2, Send, KeyRound, ClipboardList, Flag, CheckCircle2, Smartphone, Bot, LockOpen, Plane, LogOut, Lock, ClipboardPaste, Share2 } from 'lucide-react';
import { takeShared } from '../lib/shared';
import { isStandalone } from '../lib/device';
import { useStore, type NewAlert } from '../lib/store';
import { analyzeMessage, type MessageResult, breakdown, SCAM_SUMMARY, SAFE_TITLE } from '../lib/scamDetector';
import { checkUrl, type UrlResult } from '../lib/urlChecker';
import { checkLogin, checkTransfer, type Detection } from '../lib/monitors';
import { php, timeAgo, uid, cur } from '../lib/format';
import type { AlertSource, GeoPoint, LoginEvent, Severity, Transfer } from '../lib/types';
import { Badge, Card, Empty, Field, Gauge, riskColor, Stat } from '../components/ui';
import { FlipList, MorphButton, RollingNumber } from '../components/motion';

type Tab = 'message' | 'link' | 'transfer' | 'login' | 'log';

const SAMPLES: { label: string; sender: string; text: string }[] = [
  { label: 'E-wallet OTP phishing', sender: '09171234567', text: 'GCash: Your account will be SUSPENDED within 24 hours due to unusual activity. Verify your account now at gcash-verify-ph.top/login and enter the OTP we send you.' },
  { label: 'Raffle prize (Tagalog)', sender: '09981112233', text: 'Congrats! Nanalo ka ng P75,000 sa anniversary raffle. Para ma-claim, magpadala ng P750 processing fee sa GCash 0998 111 2233 ngayon din.' },
  { label: 'Family emergency', sender: '09265554444', text: 'Ma, bago kong number to. Naaksidente ako sa motor, nasa ospital ako. Padala ka 8k ngayon din pls, wag mo muna sabihin kay papa.' },
  { label: 'Task / job scam', sender: '+44 7700 900123', text: 'HIRING! Earn P2,500 per day, simple tasks lang — like and subscribe sa YouTube videos. No experience needed. Chat us on Telegram: t.me/easyjobsph' },
  { label: 'Parcel fee', sender: '09456667777', text: 'Your parcel is on hold at customs. Pay the P89 customs fee to re-schedule delivery: bit.ly/ph-parcel-fee' },
  { label: 'Normal message', sender: '09170001111', text: 'Inday, ang order mo nga 3 ka bilao sang pancit, ready na sa 4pm. Salamat!' },
];

const CITIES: Record<string, GeoPoint> = {
  iloilo: { city: 'Iloilo City', lat: 10.7202, lon: 122.5621 },
  bacolod: { city: 'Bacolod', lat: 10.6765, lon: 122.9509 },
  manila: { city: 'Manila', lat: 14.5995, lon: 120.9842 },
  cebu: { city: 'Cebu City', lat: 10.3157, lon: 123.8854 },
  abroad: { city: 'Lagos, Nigeria', lat: 6.5244, lon: 3.3792 },
};

const toAlerts = (ds: Detection[]): NewAlert[] => ds.map(({ severity, title, detail }) => ({ severity, title, detail }));

export default function Security() {
  const { state, update, notify } = useStore();
  const [tab, setTab] = useState<Tab>('message');

  const unread = state.alerts.filter((a) => !a.read);
  const last7 = state.alerts.filter((a) => Date.now() - new Date(a.time).getTime() < 7 * 86400000);
  const crit = unread.filter((a) => a.severity === 'critical').length;
  const warn = unread.filter((a) => a.severity === 'warning').length;
  const safety = Math.max(0, 100 - crit * 25 - warn * 10);

  const [notifPerm, setNotifPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  const enableNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    setNotifPerm(await Notification.requestPermission());
  };

  return (
    <div className="grid">
      <div className="tabs span-2" role="tablist">
        {([
          ['message', <><MessageSquareWarning size={16} className="ico" aria-hidden /> Scam message scanner</>],
          ['link', <><Link2 size={16} className="ico" aria-hidden /> Link checker</>],
          ['transfer', <><Send size={16} className="ico" aria-hidden /> Transfer guard</>],
          ['login', <><KeyRound size={16} className="ico" aria-hidden /> Login &amp; attack monitor</>],
          ['log', <><ClipboardList size={16} className="ico" aria-hidden /> Alert log ({unread.length})</>],
        ] as [Tab, ReactNode][]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'message' && <MessageScanner notify={notify} />}
      {tab === 'link' && <LinkChecker notify={notify} />}
      {tab === 'transfer' && <TransferGuard />}
      {tab === 'login' && <LoginMonitor />}
      {tab === 'log' && (
        <Card title="All security alerts" className="span-2" action={
          <div className="row">
            <button className="btn ghost" onClick={() => update((s) => ({ ...s, alerts: s.alerts.map((a) => ({ ...a, read: true })) }))}>Mark all read</button>
            <button className="btn ghost danger" onClick={() => update((s) => ({ ...s, alerts: [] }))}>Clear</button>
          </div>
        }>
          {state.alerts.length === 0 ? <Empty>No alerts yet.</Empty> : (
            <ul className="alert-log">
              {state.alerts.map((a) => (
                <li key={a.id} className={`sev-${a.severity} ${a.read ? '' : 'unread'}`} onClick={() => update((s) => ({ ...s, alerts: s.alerts.map((x) => (x.id === a.id ? { ...x, read: true } : x)) }))}>
                  <Badge kind={a.severity} />
                  <div><b>{a.title}</b><p>{a.detail}</p></div>
                  <small className="muted">{a.source}<br />{timeAgo(a.time)}</small>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card title="Protection status">
        <Gauge value={safety} min={0} max={100} label={safety >= 80 ? 'Protected' : safety >= 50 ? 'At risk' : 'Action needed'} color={safety >= 80 ? 'var(--good)' : safety >= 50 ? 'var(--warn)' : 'var(--bad)'} />
        <div className="row center wrap">
          {notifPerm === 'granted' ? <Badge kind="good">Phone/desktop alerts on</Badge> : notifPerm !== 'unsupported' && <button className="btn ghost" onClick={enableNotifications}><Bell size={16} className="ico" aria-hidden /> Turn on device alerts</button>}
        </div>
      </Card>
      <div className="stats">
        <Stat label="Unread critical" value={crit} tone={crit ? 'bad' : 'good'} />
        <Stat label="Unread warnings" value={warn} tone={warn ? 'warn' : 'good'} />
        <Stat label="Alerts (7 days)" value={last7.length} />
      </div>

      <Card title="Stay safe: the 5 golden rules" className="span-2">
        <ol className="tips cols">
          <li><b>Never share your OTP, PIN or password</b> — not with bank staff, police, or family.</li>
          <li><b>Don’t click links in texts.</b> Open your bank or e-wallet app directly instead.</li>
          <li><b>Verify by calling back</b> on a number you already know — not the number that messaged you.</li>
          <li><b>Too good to be true = scam.</b> Prizes, “guaranteed” returns and easy jobs that ask for fees.</li>
          <li><b>Report fast:</b> call your bank’s official hotline to freeze your account, then CICC 1326.</li>
        </ol>
      </Card>
    </div>
  );
}

type Notify = (source: AlertSource, alerts: NewAlert[]) => void;

function RiskPanel({ score, level, title, children }: { score: number; level: MessageResult['level']; title: string; children: ReactNode }) {
  return (
    <div className={`risk-panel risk-${level}`}>
      <div className="risk-head">
        <Gauge value={score} min={0} max={100} label="risk" color={riskColor(level)} />
        <div>
          <Badge kind={level} />
          <h3>{title}</h3>
        </div>
      </div>
      {children}
    </div>
  );
}

/** How to send texts and emails from the phone to the scanner. */
function PhoneScanCard() {
  const android = /Android/i.test(navigator.userAgent);
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const installed = isStandalone();
  const [open, setOpen] = useState(false);
  return (
    <Card title="Check texts and emails from your phone" className="span-2 phone-scan">
      <p className="muted">Got a suspicious text or email? Send it to Centimo in two taps. Centimo checks it on your phone and warns you if it’s a scam. Nothing is uploaded.</p>
      <ol className="phone-steps">
        <li><b>Share it.</b> Long-press the message (or open the email), tap <b>Share</b>, pick <b>Centimo</b>.{!installed && ' Install Centimo first: browser menu → Add to Home screen / Install app.'}</li>
        <li><b>Or copy it.</b> Long-press, tap <b>Copy</b>, open Centimo and tap <b>Paste &amp; scan</b>.</li>
        <li><b>Get the warning.</b> Turn on device alerts above, so a scam shows as a phone notification too.</li>
      </ol>
      <button className="link" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide' : 'Show'} details for {ios ? 'iPhone' : android ? 'Android' : 'iPhone and Android'}</button>
      {open && (
        <ul className="phone-detail muted">
          {(android || !ios) && <li><b>Android:</b> after installing from Chrome, Centimo is in the Share menu of Messages, Gmail, Messenger and Viber.</li>}
          {(ios || !android) && <li><b>iPhone:</b> Safari apps can’t appear in the Share menu, so use Copy → Paste &amp; scan. Or make a Shortcut: <i>Receive text from Share Sheet → Open URL</i> <code>{window.location.origin + window.location.pathname}?text=</code> + Shortcut Input.</li>}
          <li>No phone app can read your texts or inbox by itself unless you give it full access. Centimo only sees what you share.</li>
        </ul>
      )}
    </Card>
  );
}

function MessageScanner({ notify }: { notify: Notify }) {
  const [text, setText] = useState('');
  const [sender, setSender] = useState('');
  const [res, setRes] = useState<MessageResult | null>(null);
  const [scanned, setScanned] = useState({ text: '', sender: '' });
  const [fromPhone, setFromPhone] = useState(false);
  const [pasteNote, setPasteNote] = useState('');

  const scan = (t = text, s = sender, shared = false) => {
    if (!t.trim()) return;
    const r = analyzeMessage(t, s);
    setRes(r);
    setScanned({ text: t, sender: s.trim() });
    if (shared && r.level === 'safe') notify('message', [{ severity: 'info', title: `Shared message: ${SAFE_TITLE.toLowerCase()}`, detail: 'Not a guarantee. Never share your OTP or PIN.' }]);
    if (r.level !== 'safe') {
      notify('message', [{
        severity: r.level === 'dangerous' ? 'critical' : 'warning',
        title: `${r.level === 'dangerous' ? 'Scam' : 'Suspicious'} message detected: ${r.category}`,
        detail: `${s ? `From ${s}: ` : ''}"${t.slice(0, 80)}${t.length > 80 ? '…' : ''}"`,
      }]);
    }
  };

  // A text or email shared to Centimo from the phone's Share menu is scanned right away.
  useEffect(() => {
    const m = takeShared();
    if (!m) return;
    setText(m.text); setSender(m.sender); setFromPhone(true);
    scan(m.text, m.sender, true);
    window.setTimeout(() => document.querySelector('.risk-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pasteAndScan = async () => {
    setPasteNote('');
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (!t) { setPasteNote('Nothing copied yet. Long-press the text or email, tap Copy, then try again.'); return; }
      setText(t); setFromPhone(false); scan(t, sender);
    } catch {
      setPasteNote('Your browser blocked reading the clipboard. Long-press the message box below and tap Paste.');
    }
  };

  return (
    <>
      <Card title="Paste a text, chat or email" className="span-2">
        {fromPhone && <p className="shared-note"><Share2 size={15} className="ico" aria-hidden /> Shared from your phone and scanned.</p>}
        <div className="row-actions"><button type="button" className="btn ghost" onClick={pasteAndScan}><ClipboardPaste size={16} className="ico" aria-hidden /> Paste &amp; scan what I copied</button></div>
        {pasteNote && <p className="muted small">{pasteNote}</p>}
        <form className="form" onSubmit={(e: FormEvent) => { e.preventDefault(); scan(); }}>
          <Field label="Sender (number or name, optional)"><input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="e.g. 0917 123 4567" /></Field>
          <Field label="Message"><textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the suspicious message here…" /></Field>
          <button className="btn" disabled={!text.trim()}>Scan message</button>
        </form>
        <h4>Try a sample</h4>
        <div className="chips">
          {SAMPLES.map((s) => (
            <button key={s.label} className="chip" onClick={() => { setText(s.text); setSender(s.sender); scan(s.text, s.sender); }}>{s.label}</button>
          ))}
        </div>
      </Card>
      <Card title="Result" className="span-2">
        {!res ? <Empty>Scan a message to see if it’s a scam. Works with English, Tagalog and Hiligaynon.</Empty> : (
          <RiskPanel score={res.score} level={res.level} title={res.level === 'safe' ? SAFE_TITLE : res.category}>
            {res.level !== 'safe' && SCAM_SUMMARY[res.category] && <p className="scam-summary"><b>Why this is a scam:</b> {SCAM_SUMMARY[res.category]}</p>}
            {res.findings.length > 0 && <MessageBreakdown text={scanned.text} sender={scanned.sender} findings={res.findings} />}
            {res.links.length > 0 && (
              <>
                <h4>Links inside</h4>
                <ul className="flags">{res.links.map((l) => <li key={l.input}><Badge kind={l.level} /> <code>{l.input}</code></li>)}</ul>
              </>
            )}
            <h4>What to do</h4>
            <ul className="advice">{res.advice.map((a) => <li key={a}>{a}</li>)}</ul>
          </RiskPanel>
        )}
      </Card>
      <PhoneScanCard />
    </>
  );
}

/** The message itself, with every suspicious part marked and numbered, then what each part means. */
function MessageBreakdown({ text, sender, findings }: { text: string; sender: string; findings: MessageResult['findings'] }) {
  const pieces = breakdown(text, findings);
  const senderFlag = findings.findIndex((f) => f.sender) + 1;
  const quote = (f: MessageResult['findings'][number]) => [...new Set(f.spans.map(([a, b]) => text.slice(a, b).trim()))].slice(0, 3);
  return (
    <>
      <h4>The message, broken down</h4>
      <div className="scam-text">
        {sender && <div className="scam-from">From: {senderFlag ? <mark data-n={senderFlag}>{sender}</mark> : sender}</div>}
        <p>{pieces.map((p, i) => (p.flag ? <mark key={i} data-n={p.flag}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</p>
      </div>
      <h4>Red flags, one by one</h4>
      <ol className="scam-flags">
        {findings.map((f, i) => (
          <li key={f.label}>
            <span className="scam-n">{i + 1}</span>
            <div>
              <b>{f.label}</b> <small>+{f.points} risk</small>
              {f.sender ? <q>{f.sender}</q> : quote(f).map((q) => <q key={q}>{q}</q>)}
              <p>{f.why}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

function LinkChecker({ notify }: { notify: Notify }) {
  const [url, setUrl] = useState('');
  const [res, setRes] = useState<UrlResult | null>(null);
  const examples = ['https://www.bdo.com.ph', 'http://bd0-online-secure.xyz/login', 'bit.ly/claim-ayuda', 'https://landbnk-verify.com/update-account', 'http://103.45.67.89/gcash'];

  const check = (u = url) => {
    if (!u.trim()) return;
    const r = checkUrl(u);
    setRes(r);
    if (r.level === 'dangerous') notify('link', [{ severity: 'critical', title: 'Phishing link detected', detail: `${r.host} — ${[...r.findings].sort((a, b) => b.points - a.points)[0]?.label ?? ''}` }]);
  };

  return (
    <>
      <Card title="Check a link before you open it">
        <form className="row" onSubmit={(e) => { e.preventDefault(); check(); }}>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link, e.g. bit.ly/xyz or bdo-verify.com" />
          <button className="btn" disabled={!url.trim()}>Check</button>
        </form>
        <h4>Examples</h4>
        <div className="chips">{examples.map((u) => <button key={u} className="chip mono" onClick={() => { setUrl(u); check(u); }}>{u}</button>)}</div>
        <p className="note">The link is checked on your device and is never opened.</p>
      </Card>
      <Card title="Result">
        {!res ? <Empty>Paste a link to check for look-alike bank sites, hidden destinations and other phishing tricks.</Empty> : (
          <RiskPanel score={res.score} level={res.level} title={res.official ? 'Official website' : res.level === 'safe' ? 'No known red flags' : res.level === 'dangerous' ? 'Do not open this link' : 'Be careful'}>
            <p><b>Domain:</b> <code>{res.host || '—'}</code></p>
            <ul className="flags">{res.findings.map((f) => <li key={f.label}>{f.points > 0 ? <Flag size={14} className="ico" aria-hidden /> : <CheckCircle2 size={14} className="ico" aria-hidden />} {f.label}{f.points > 0 && <small> +{f.points}</small>}</li>)}</ul>
          </RiskPanel>
        )}
      </Card>
    </>
  );
}

function TransferGuard() {
  const { state, update, notify } = useStore();
  const [f, setF] = useState({ recipient: '', amount: '', channel: 'InstaPay', time: '' });
  const [held, setHeld] = useState<{ tx: Transfer; detections: Detection[] } | null>(null);
  const [credChange, setCredChange] = useState<string | undefined>();
  const recipients = useMemo(() => [...new Set(state.transfers.map((t) => t.recipient))], [state.transfers]);

  const commit = (tx: Transfer, detections: Detection[]) => {
    update((s) => ({ ...s, transfers: [...s.transfers, tx], accountBalance: s.accountBalance - tx.amount }));
    notify('transaction', detections.length ? toAlerts(detections) : [{ severity: 'info', title: 'Transfer sent', detail: `${php(tx.amount)} to ${tx.recipient} via ${tx.channel}.` }]);
    setHeld(null);
    setF({ ...f, amount: '', recipient: '' });
  };

  /** Returns false when nothing was sent (bad input, wrong PIN, not enough money, or held by the guard). */
  const submit = async (): Promise<boolean> => {
    const amount = Number(f.amount);
    if (!amount || !f.recipient.trim()) return false;
    if (!(await requirePin('business', state.account.pinSalt, state.account.pinHash, `Enter your PIN to send ${php(amount)}`, `To ${f.recipient.trim()} via ${f.channel}.`))) return false;
    if (amount > state.accountBalance) {
      notify('transaction', [{ severity: 'info', title: 'Insufficient balance', detail: `You only have ${php(state.accountBalance)}.` }]);
      return false;
    }
    const time = f.time ? new Date(f.time).toISOString() : new Date().toISOString();
    const tx: Transfer = { id: uid(), time, amount, recipient: f.recipient.trim(), channel: f.channel };
    const detections = checkTransfer(tx, { history: state.transfers, balanceBefore: state.accountBalance, lastCredentialChange: credChange });
    if (detections.some((d) => d.severity !== 'info')) { setHeld({ tx, detections }); return false; }
    commit(tx, detections);
    return true;
  };

  const cancelHeld = () => {
    if (!held) return;
    notify('transaction', [{ severity: 'info', title: 'Risky transfer cancelled', detail: `${php(held.tx.amount)} to ${held.tx.recipient} was stopped. Good call — always verify first.` }]);
    setHeld(null);
  };

  return (
    <>
      <Card title="Send money (protected)">
        <div className="send-balance"><small className="muted">Balance</small><b className="money"><RollingNumber value={state.accountBalance} format={php} /></b></div>
        <form className="form" onSubmit={(e) => e.preventDefault()}>
          <Field label="Recipient">
            <input list="recipients" value={f.recipient} onChange={(e) => setF({ ...f, recipient: e.target.value })} placeholder="Name or account" required />
            <datalist id="recipients">{recipients.map((r) => <option key={r} value={r} />)}</datalist>
          </Field>
          <div className="row">
            <Field label={`Amount (${cur()})`}><input type="number" min="1" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></Field>
            <Field label="Channel">
              <select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })}>{['InstaPay', 'PESONet', 'E-wallet', 'Bills pay'].map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
          </div>
          <Field label="Time (optional — to demo late-night transfers)"><input type="datetime-local" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
          <MorphButton className="send-btn" onAction={submit} doneLabel="Sent"><Send size={16} /> Send</MorphButton>
        </form>
        <h4>Demo scenarios</h4>
        <div className="chips">
          <button className="chip" onClick={() => setF({ ...f, recipient: 'Panay Grocery Supply', amount: '8000' })}>Normal supplier payment</button>
          <button className="chip" onClick={() => setF({ ...f, recipient: 'Unknown – J. Santos', amount: '45000' })}>Drain to stranger</button>
          <button className="chip" onClick={() => setF({ ...f, recipient: 'Crypto Agent Mark', amount: '12000' })}>Large, new recipient</button>
          <button className="chip" onClick={() => { setCredChange(new Date().toISOString()); notify('login', [{ severity: 'warning', title: 'Password changed', detail: 'Your password was changed just now. If this was not you, freeze your account.' }]); }}>Simulate password change</button>
        </div>
      </Card>

      <Card title="Guard decision">
        {held ? (
          <div className="risk-panel risk-dangerous">
            <h3><Lock size={20} className="ico" aria-hidden /> Transfer on hold</h3>
            <p><b className="money">{php(held.tx.amount)}</b> to <b>{held.tx.recipient}</b> via {held.tx.channel}</p>
            <ul className="flags">{held.detections.map((d) => <li key={d.rule}><Badge kind={d.severity} /> <b>{d.title}.</b> {d.detail}</li>)}</ul>
            <p className="note warn">Is someone on the phone telling you to do this? Hang up. Scammers pressure you to act fast.</p>
            <div className="row">
              <button className="btn" onClick={cancelHeld}>Cancel transfer</button>
              <button className="btn ghost danger" onClick={() => commit(held.tx, held.detections)}>I verified it — send anyway</button>
            </div>
          </div>
        ) : (
          <Empty>Every transfer is checked for amount spikes, new recipients, account draining, rapid-fire sending, late-night activity and sends right after a password change.</Empty>
        )}
        <h4>Recent transfers</h4>
        <FlipList className="list">
          {[...state.transfers].sort((a, b) => b.time.localeCompare(a.time)).slice(0, 6).map((t) => (
            <li key={t.id} className="row-between"><span>{t.recipient}<br /><small className="muted">{t.channel} · {timeAgo(t.time)}</small></span><b>−{php(t.amount)}</b></li>
          ))}
        </FlipList>
      </Card>
    </>
  );
}

function LoginMonitor() {
  const { state, update, notify } = useStore();
  const sorted = [...state.logins].sort((a, b) => b.time.localeCompare(a.time));
  const lockedUntil = useMemo(() => {
    const fails = sorted.filter((l) => !l.success && Date.now() - new Date(l.time).getTime() < 15 * 60000);
    return fails.length >= 5 ? new Date(new Date(fails[0].time).getTime() + 15 * 60000) : null;
  }, [sorted]);

  /** Record a sequence of login events, running detection on each in order. */
  const simulate = (events: Omit<LoginEvent, 'id' | 'time'>[], spacingSec = 20) => {
    const base = Date.now() - events.length * spacingSec * 1000;
    let history = state.logins;
    const all: NewAlert[] = [];
    events.forEach((e, i) => {
      const ev: LoginEvent = { ...e, id: uid(), time: new Date(base + i * spacingSec * 1000).toISOString() };
      all.push(...toAlerts(checkLogin(ev, history, state.knownDevices)));
      history = [...history, ev];
    });
    update((s) => ({ ...s, logins: history }));
    if (all.length) notify('login', all);
    else notify('login', [{ severity: 'info', title: 'Normal sign-in', detail: 'Recognized device and location. No action needed.' }]);
  };

  const trust = (device: string) => update((s) => ({ ...s, knownDevices: [...new Set([...s.knownDevices, device])] }));
  const logoutOthers = () => {
    update((s) => ({ ...s, knownDevices: s.knownDevices.slice(0, 1) }));
    notify('login', [{ severity: 'info', title: 'Other devices signed out', detail: 'Only your primary device stays logged in. Change your password next.' }]);
  };

  const sev = (l: LoginEvent): Severity | 'good' => (!l.success ? 'warning' : state.knownDevices.includes(l.device) ? 'good' : 'critical');

  return (
    <>
      <Card title="Simulate attacks (demo)">
        <p className="muted">See how Centimo detects account takeover attempts in real time.</p>
        <div className="sim-grid">
          <button className="sim" onClick={() => simulate([{ success: true, device: state.knownDevices[0] ?? 'Android – Samsung A15', location: CITIES.iloilo }])}>
            <b><CheckCircle2 size={16} className="ico" aria-hidden /> Normal login</b><small>Your phone, Iloilo City</small>
          </button>
          <button className="sim" onClick={() => simulate([{ success: true, device: 'iPhone 13 (unknown)', location: CITIES.bacolod }])}>
            <b><Smartphone size={16} className="ico" aria-hidden /> New device</b><small>Unrecognized phone in Bacolod</small>
          </button>
          <button className="sim" onClick={() => simulate(Array.from({ length: 6 }, () => ({ success: false, device: 'Linux – Python script', location: CITIES.abroad })), 8)}>
            <b><Bot size={16} className="ico" aria-hidden /> Brute-force attack</b><small>Bot guessing passwords from abroad</small>
          </button>
          <button className="sim" onClick={() => simulate([...Array.from({ length: 3 }, () => ({ success: false, device: 'Windows PC – Chrome', location: CITIES.manila })), { success: true, device: 'Windows PC – Chrome', location: CITIES.manila }], 30)}>
            <b><LockOpen size={16} className="ico" aria-hidden /> Password guessed</b><small>3 fails then success, Manila</small>
          </button>
          <button className="sim" onClick={() => simulate([{ success: true, device: state.knownDevices[0] ?? 'Android – Samsung A15', location: CITIES.iloilo }, { success: true, device: 'Windows PC – Edge', location: CITIES.abroad }], 900)}>
            <b><Plane size={16} className="ico" aria-hidden /> Impossible travel</b><small>Login from Nigeria minutes after Iloilo</small>
          </button>
          <button className="sim danger" onClick={logoutOthers}>
            <b><LogOut size={16} className="ico" aria-hidden /> Log out other devices</b><small>Emergency response</small>
          </button>
        </div>
        {lockedUntil && <p className="note bad"><Lock size={15} className="ico" aria-hidden /> Account temporarily locked until {lockedUntil.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })} after repeated failed logins.</p>}
      </Card>

      <Card title="Sign-in history">
        <p className="muted">Trusted devices: {state.knownDevices.join(', ') || 'none'}</p>
        {sorted.length === 0 ? <Empty>No sign-ins yet.</Empty> : (
          <div className="table-wrap short">
            <table>
              <thead><tr><th>When</th><th>Device</th><th>Where</th><th>Result</th><th /></tr></thead>
              <tbody>
                {sorted.slice(0, 30).map((l) => (
                  <tr key={l.id}>
                    <td>{timeAgo(l.time)}</td>
                    <td>{l.device}</td>
                    <td>{l.location.city}</td>
                    <td><Badge kind={sev(l)}>{l.success ? (state.knownDevices.includes(l.device) ? 'OK' : 'New device') : 'Failed'}</Badge></td>
                    <td>{l.success && !state.knownDevices.includes(l.device) && <button className="link" onClick={() => trust(l.device)}>Trust</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
