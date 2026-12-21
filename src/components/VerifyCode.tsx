import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Mail, MessageSquareText, ShieldCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { useBank } from '../lib/bankStore';
import { hashPin, makeSalt } from '../lib/account';
import { CODE_TRIES, CODE_TTL_MS, RESEND_MS, channelOf, isVerified, maskContact, newCode } from '../lib/verify';

/**
 * Before anyone sees or types personal information (Data Privacy Act of 2012), Centimo checks it's really
 * the owner: a 6-digit code goes to the account's mobile number or email. Once confirmed, it isn't asked
 * again for 30 days, or until the number or email changes.
 *
 * `requireVerified(reason)` resolves true to go ahead, false if the person cancels.
 */
export type Who = 'business' | 'bank';
type Req = { reason: string; who: Who; done: (ok: boolean) => void };
let host: ((r: Req) => void) | null = null;
let verifiedNow: (who: Who) => boolean = () => false;

export function requireVerified(reason: string, who: Who = 'business'): Promise<boolean> {
  if (verifiedNow(who)) return Promise.resolve(true);
  return new Promise((done) => (host ? host({ reason, who, done }) : done(false)));
}

/**
 * For a page or drawer that shows someone's personal details: asks for the code when it opens.
 * Returns true once verified; calls onCancel if the person says "Not now".
 */
export function useVerifiedView(who: Who, reason: string, onCancel: () => void): boolean {
  const [ok, setOk] = useState(() => verifiedNow(who));
  useEffect(() => {
    if (ok) return;
    let live = true;
    void requireVerified(reason, who).then((r) => { if (!live) return; if (r) setOk(true); else onCancel(); });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ok;
}

/** Mounted once, inside the store provider. */
export function VerifyCodeHost() {
  const { state, update } = useStore();
  const { bank, setBank } = useBank();
  const [req, setReq] = useState<Req | null>(null);
  verifiedNow = (who) => (who === 'bank' ? isVerified(bank) : isVerified(state.account));
  useEffect(() => { host = (r) => setReq(r); return () => { host = null; }; }, []);
  if (!req) return null;
  const close = (ok: boolean) => { req.done(ok); setReq(null); };
  const contact = (req.who === 'bank' ? bank.contact : state.account.contact) ?? '';
  const stamp = (c = '') => ({ contact: c, channel: channelOf(c), at: new Date().toISOString() });
  return createPortal(
    <div className="sheet-backdrop pin-backdrop" onClick={() => close(false)}>
      <div className="sheet pin-sheet verify-sheet" role="dialog" aria-modal="true" aria-label="Verify it's you" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <CodeForm contact={contact} who={req.who} reason={req.reason} onCancel={() => close(false)} onOk={() => {
          if (req.who === 'bank') setBank((b) => ({ ...b, contactCheck: stamp(b.contact) }));
          else update((s) => ({ ...s, account: { ...s.account, contactCheck: stamp(s.account.contact) } }));
          close(true);
        }} />
      </div>
    </div>,
    document.body,
  );
}

function CodeForm({ contact, who, reason, onOk, onCancel }: { contact: string; who: Who; reason: string; onOk: () => void; onCancel: () => void }) {
  const ch = channelOf(contact);
  const where = maskContact(contact);
  const [sent, setSent] = useState<{ hash: string; salt: string; at: number; demo: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [tries, setTries] = useState(0);
  const [now, setNow] = useState(Date.now());
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!sent) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [sent]);

  const send = async () => {
    const c = newCode();
    const salt = makeSalt();
    setSent({ hash: await hashPin(c, salt), salt, at: Date.now(), demo: c });
    setNow(Date.now()); setCode(''); setMsg(''); setTries(0);
    window.setTimeout(() => ref.current?.focus(), 50);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sent || code.length !== 6) return;
    if (Date.now() - sent.at > CODE_TTL_MS) { setMsg('That code has expired. Send a new one.'); return; }
    if (tries >= CODE_TRIES) { setMsg('Too many tries. Send a new code.'); return; }
    if ((await hashPin(code, sent.salt)) === sent.hash) { onOk(); return; }
    setTries((t) => t + 1); setCode('');
    setMsg(tries + 1 >= CODE_TRIES ? 'Too many tries. Send a new code.' : `That code is not right. ${CODE_TRIES - tries - 1} tries left.`);
    ref.current?.focus();
  };
  const wait = sent ? Math.max(0, Math.ceil((sent.at + RESEND_MS - now) / 1000)) : 0;

  if (!contact) {
    return (
      <div className="pin-form">
        <div className="pin-ico"><ShieldCheck size={22} aria-hidden /></div>
        <h3>Add your mobile number or email first</h3>
        <p className="muted">We send a code there to check it's really you before showing personal information.</p>
        <div className="pin-actions"><button type="button" className="btn" onClick={onCancel}>OK</button></div>
      </div>
    );
  }

  return (
    <form className="pin-form" onSubmit={submit}>
      <div className="pin-ico">{ch === 'email' ? <Mail size={22} aria-hidden /> : <MessageSquareText size={22} aria-hidden />}</div>
      <h3>Verify it's you</h3>
      <p className="muted">{reason} we first send a 6-digit code to your {who === 'bank' ? 'work ' : ''}{ch === 'email' ? 'email' : 'mobile number'} <b>{where}</b>. The Data Privacy Act asks us to check it's really you.</p>
      {!sent ? (
        <div className="pin-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Not now</button>
          <button type="button" className="btn" onClick={send}>Send code by {ch === 'email' ? 'email' : 'text'}</button>
        </div>
      ) : (
        <>
          <div className="demo-inbox" role="status">
            <small>Demo only: nothing is really sent. This is what the {ch === 'email' ? 'email' : 'text'} would say:</small>
            <span>Your Centimo code is <b>{sent.demo}</b>. It expires in 5 minutes. Never share this code with anyone, even Centimo staff.</span>
          </div>
          <input ref={ref} className="pin-input code-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d*" maxLength={6} aria-label="6-digit code" placeholder="••••••"
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setMsg(''); }} />
          <p className={`pin-msg ${msg ? 'show' : ''}`} role="alert">{msg || ' '}</p>
          <div className="pin-actions">
            <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
            <button className="btn" disabled={code.length !== 6}>Verify</button>
          </div>
          <p className="fine">{wait ? `Didn't get it? You can send a new code in ${wait}s.` : <>Didn't get it? <button type="button" className="link" onClick={send}>Send a new code</button></>}</p>
        </>
      )}
    </form>
  );
}
