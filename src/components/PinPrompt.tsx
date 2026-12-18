import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LockKeyhole } from 'lucide-react';
import { verifyPin } from '../lib/account';
import { MODES, markConfirmed, reauthMode, recentlyConfirmed, setReauthMode, type ReauthMode, type Scope } from '../lib/reauth';

/**
 * Asking for the PIN again. `askPin` opens a small sheet over the page and resolves with the PIN
 * once `verify` accepts it (or null if cancelled). `PinWall` does the same inline, in place of a page.
 */
export interface AskOpts {
  title: string;
  reason?: string;
  /** Returns true when the PIN is right. */
  verify: (pin: string) => Promise<boolean>;
  confirm?: string;
  /** Mark this scope as confirmed after success (for the grace period). */
  scope?: Scope;
  /** Skip asking when the PIN was entered recently (only for actions that don't need the PIN itself). */
  allowRecent?: boolean;
}

type Req = AskOpts & { done: (pin: string | null) => void };
let host: ((r: Req) => void) | null = null;

export function askPin(o: AskOpts): Promise<string | null> {
  if (o.allowRecent && o.scope && recentlyConfirmed(o.scope)) return Promise.resolve('');
  return new Promise((done) => (host ? host({ ...o, done }) : done(null)));
}

/** Wrong PINs: five tries, then a 30-second wait. */
function useTries() {
  const [wrong, setWrong] = useState(0);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (until <= now) return; const t = window.setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [until, now]);
  const waiting = until > now;
  const miss = () => { const n = wrong + 1; setWrong(n); if (n % 5 === 0) { setUntil(Date.now() + 30_000); setNow(Date.now()); } };
  return { waiting, left: Math.ceil((until - now) / 1000), miss, reset: () => setWrong(0), wrong };
}

function PinForm({ title, reason, confirm = 'Confirm', verify, onOk, onCancel, autoFocus = true }: { title: ReactNode; reason?: ReactNode; confirm?: string; verify: (p: string) => Promise<boolean>; onOk: (p: string) => void; onCancel?: () => void; autoFocus?: boolean }) {
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const t = useTries();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (t.waiting || busy || pin.length < 4) return;
    setBusy(true);
    const ok = await verify(pin);
    setBusy(false);
    if (ok) { t.reset(); onOk(pin); return; }
    t.miss(); setPin(''); setMsg('Wrong PIN. Try again.'); ref.current?.focus();
  };
  return (
    <form className="pin-form" onSubmit={submit}>
      <div className="pin-ico"><LockKeyhole size={22} aria-hidden /></div>
      <h3>{title}</h3>
      {reason && <p className="muted">{reason}</p>}
      <input ref={ref} className="pin-input" type="password" inputMode="numeric" autoComplete="off" pattern="\d*" maxLength={6} aria-label="Your PIN" placeholder="••••"
        value={pin} disabled={t.waiting} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 6)); setMsg(''); }} />
      <p className={`pin-msg ${msg || t.waiting ? 'show' : ''}`} role="alert">{t.waiting ? `Too many tries. Wait ${t.left}s.` : msg || ' '}</p>
      <div className="pin-actions">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn" disabled={pin.length < 4 || t.waiting || busy}>{busy ? 'Checking…' : confirm}</button>
      </div>
      <p className="fine">Centimo staff will never ask for your PIN.</p>
    </form>
  );
}

/** Mounted once; shows the PIN sheet when something calls askPin. */
export function PinPromptHost() {
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => { host = (r) => setReq(r); return () => { host = null; }; }, []);
  useEffect(() => {
    if (!req) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { req.done(null); setReq(null); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [req]);
  if (!req) return null;
  const close = (pin: string | null) => { if (pin !== null && req.scope) markConfirmed(req.scope); req.done(pin); setReq(null); };
  return createPortal(
    <div className="sheet-backdrop pin-backdrop" onClick={() => close(null)}>
      <div className="sheet pin-sheet" role="dialog" aria-modal="true" aria-label={req.title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <PinForm title={req.title} reason={req.reason} confirm={req.confirm} verify={req.verify} onOk={(p) => close(p)} onCancel={() => close(null)} />
      </div>
    </div>,
    document.body,
  );
}

/** In place of a page: asks for the PIN before showing it. */
export function PinWall({ scope, what, verify, children }: { scope: Scope; what: string; verify: (p: string) => Promise<boolean>; children: ReactNode }) {
  const [ok, setOk] = useState(() => recentlyConfirmed(scope));
  if (ok) return <>{children}</>;
  return (
    <div className="card pin-wall">
      <PinForm title={`Enter your PIN to open ${what}`} reason="This page has money or personal details, so Centimo asks again — even when the app is unlocked. That keeps it private on a shared phone." confirm="Open" verify={verify} onOk={() => { markConfirmed(scope); setOk(true); }} />
    </div>
  );
}

/** "Ask for my PIN again": every time, or after a short while. */
export function ReauthSetting() {
  const [m, setM] = useState<ReauthMode>(reauthMode);
  return (
    <label className="field reauth-setting">
      <span>Ask for my PIN again on money pages and actions</span>
      <select value={m} onChange={(e) => { const v = e.target.value as ReauthMode; setReauthMode(v); setM(v); }}>
        {MODES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
      </select>
      <small className="muted">Loans, sharing, profile, backups, approving and exporting always need the PIN. “After 2 minutes” means you won’t be asked twice in a row.</small>
    </label>
  );
}

/**
 * Before a money action: ask for the PIN (skipped within the grace period, unless "every time").
 * Resolves true to go ahead. With no PIN set there is nothing to check.
 */
export async function requirePin(scope: Scope, salt: string | undefined, hash: string | undefined, title: string, reason?: string): Promise<boolean> {
  if (!hash) return true;
  const p = await askPin({ title, reason, scope, allowRecent: true, confirm: 'Confirm', verify: (x) => verifyPin(x, salt, hash) });
  return p !== null;
}
