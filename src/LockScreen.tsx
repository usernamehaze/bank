import { useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, ShieldCheck } from 'lucide-react';
import { useStore } from './lib/store';
import { verifyPin } from './lib/account';
import { hasShared } from './lib/shared';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'forgot', '0', 'del'];
const MAX_TRIES = 5;

/** Shown when the app is locked: a PIN keypad. The PIN is checked against its salted hash. */
export default function LockScreen() {
  const { state, update, reset } = useStore();
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  const [msg, setMsg] = useState('');
  const [tries, setTries] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [, tick] = useState(0);
  const checking = useRef(false);
  const waiting = waitUntil > Date.now();
  const first = (state.account.name || state.profile.owner).split(' ')[0];

  useEffect(() => {
    if (!waiting) return;
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [waiting]);

  const unlock = () => update((s) => ({ ...s, ui: { ...s.ui, locked: false } }));
  const wrong = () => {
    const n = tries + 1;
    setTries(n);
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
    setPin('');
    if (n >= MAX_TRIES) { setWaitUntil(Date.now() + 30_000); setTries(0); setMsg('Too many tries. Wait 30 seconds.'); }
    else setMsg(`Wrong PIN. ${MAX_TRIES - n} ${MAX_TRIES - n === 1 ? 'try' : 'tries'} left.`);
  };

  const press = async (k: string) => {
    if (waiting || checking.current) return;
    if (k === 'del') { setPin((p) => p.slice(0, -1)); return; }
    if (k === 'forgot') {
      if (confirm('Forgot your PIN? For your safety, the only way back in is to erase the data saved on this device and start again. Erase it now?')) { reset(); window.location.hash = '#/setup'; }
      return;
    }
    const next = (pin + k).slice(0, 6);
    setPin(next);
    setMsg('');
    if (next.length >= 4) {
      checking.current = true;
      const ok = await verifyPin(next, state.account.pinSalt, state.account.pinHash);
      checking.current = false;
      if (ok) unlock();
      else if (next.length === 6) wrong();
    }
  };

  const submit = async () => {
    if (pin.length < 4) return;
    if (await verifyPin(pin, state.account.pinSalt, state.account.pinHash)) unlock(); else wrong();
  };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter') submit();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const left = Math.ceil((waitUntil - Date.now()) / 1000);
  return (
    <div className="lock" role="dialog" aria-modal="true" aria-label="Enter your PIN">
      <div className="lock-card">
        <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={64} height={64} />
        <h1>Welcome back{first ? `, ${first}` : ''}</h1>
        <p className="muted">{hasShared() ? 'Enter your PIN to check the message you shared' : `${state.profile.businessName} · Enter your PIN`}</p>
        <div className={`pin-dots ${shake ? 'shake' : ''}`} aria-live="polite" aria-label={`${pin.length} digits entered`}>
          {Array.from({ length: 6 }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
        </div>
        <p className={`lock-msg ${msg ? 'show' : ''}`} role="alert">{waiting ? `Too many tries. Wait ${left}s.` : msg || ' '}</p>
        <div className="keypad">
          {KEYS.map((k) => k === 'forgot'
            ? <button key={k} className="kp-text" onClick={() => press(k)}>Forgot?</button>
            : k === 'del'
              ? <button key={k} className="kp-text" onClick={() => press(k)} aria-label="Delete"><Delete size={22} /></button>
              : <button key={k} onClick={() => press(k)} disabled={waiting}>{k}</button>)}
        </div>
        <button className="btn block" onClick={submit} disabled={pin.length < 4 || waiting}><Fingerprint size={17} /> Unlock</button>
        <p className="fine"><ShieldCheck size={14} /> Centimo staff will never ask for this PIN.</p>
      </div>
    </div>
  );
}
