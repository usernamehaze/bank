import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, Eye, EyeOff, Fingerprint, Languages, Lock, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import { useStore } from './lib/store';
import { hashPin, makeSalt, pinProblem, verifyPin } from './lib/account';
import { CountUp } from './components/ui';
import { php } from './lib/format';

/** #/login (sign in) and #/signup (create account): a split page with the brand on one side and the form on the other. */
export default function Auth() {
  const { state, update, reset } = useStore();
  const hasPin = !!state.account.pinHash;
  const [tab, setTab] = useState<'in' | 'up'>(() => (window.location.hash.startsWith('#/signup') || !hasPin ? 'up' : 'in'));
  useEffect(() => {
    const on = () => setTab(window.location.hash.startsWith('#/signup') ? 'up' : 'in');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Sign in
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) { setErr('Enter your 4–6 digit PIN.'); return; }
    setBusy(true);
    const ok = await verifyPin(pin, state.account.pinSalt, state.account.pinHash);
    setBusy(false);
    if (ok) { update((s) => ({ ...s, ui: { ...s.ui, locked: false } })); window.location.hash = '#/dashboard'; return; }
    setErr('That PIN is not right. Try again.'); setPin(''); setShake(true); window.setTimeout(() => setShake(false), 450);
  };

  // Sign up
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const p1Err = pinProblem(p1);
  const upErrors = { name: !name.trim(), contact: !contact.trim(), p1: !!p1Err, p2: p1 !== p2, agree: !agree };
  const signUp = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(upErrors).some(Boolean)) return;
    if (hasPin && !confirm('There is already a Centimo account on this device. Replace it with a new one? Your business data stays.')) return;
    const salt = makeSalt();
    const hash = await hashPin(p1, salt);
    const code = `${name.trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'CENT'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    update((s) => ({
      ...s,
      profile: { ...s.profile, owner: name.trim() },
      account: { ...s.account, name: name.trim(), contact: contact.trim(), pinSalt: salt, pinHash: hash, kyc: { status: 'none' }, funding: [], referralCode: code },
      ui: { ...s.ui, locked: false },
    }));
    window.location.hash = '#/setup?from=signup';
  };

  const go = (t: 'in' | 'up') => { window.location.hash = t === 'in' ? '#/login' : '#/signup'; setTab(t); setErr(''); setTried(false); };
  const first = (state.account.name || state.profile.owner).split(' ')[0];

  return (
    <div className="auth">
      <aside className="auth-brand">
        <a href="#/" className="auth-back"><ArrowLeft size={16} /> Back to website</a>
        <img className="auth-logo" src="brand/centimo/split-coin-intro-dark.svg" alt="Centimo" />
        <h2>Every centimo counts.<br /><span>Guard every one.</span></h2>
        <p>Books, taxes, loans and scam protection for small businesses, in one app.</p>
        <div className="auth-card" aria-hidden="true">
          <div className="row-between"><small>Total cash</small><em>↗ 1.5%</em></div>
          <b><CountUp value={55000} format={php} duration={1400} /></b>
          <div className="auth-bars">{[42, 58, 50, 66, 61, 78, 90].map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${300 + i * 70}ms` }} />)}</div>
        </div>
        <div className="auth-alert" aria-hidden="true"><ShieldCheck size={18} /><span><b>Scam text blocked</b><small>"Verify your account, send your OTP…"</small></span></div>
        <ul className="auth-points">
          <li><Lock size={15} /> Data stays on your device</li>
          <li><WifiOff size={15} /> Works offline</li>
          <li><Languages size={15} /> English, Tagalog & Hiligaynon</li>
        </ul>
      </aside>

      <main className="auth-main">
        <div className="auth-form">
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={44} height={44} className="auth-mark" />
          <div className="seg auth-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'in'} className={tab === 'in' ? 'on' : ''} onClick={() => go('in')}>Sign in</button>
            <button role="tab" aria-selected={tab === 'up'} className={tab === 'up' ? 'on' : ''} onClick={() => go('up')}>Sign up</button>
          </div>

          {tab === 'in' ? (
            hasPin ? (
              <form onSubmit={signIn} noValidate className="auth-pane" key="in">
                <h1>Welcome back{first ? `, ${first}` : ''}</h1>
                <p className="muted">{state.profile.businessName} · {state.account.contact}</p>
                <label className={`field ${err ? 'invalid' : ''}`}><span>PIN</span>
                  <div className={`pin-input ${shake ? 'shake' : ''}`}>
                    <input type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" maxLength={6} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} autoFocus placeholder="••••" />
                    <button type="button" className="icon-btn sm" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide PIN' : 'Show PIN'}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                  </div>
                  {err && <small className="req" role="alert">{err}</small>}
                </label>
                <button className="btn lg block" disabled={busy}><Fingerprint size={18} /> Sign in</button>
                <div className="row-between auth-links">
                  <button type="button" className="link" onClick={() => { if (confirm('Forgot your PIN? For your safety, the only way back in is to erase the data saved on this device. Erase it now?')) { reset(); go('up'); } }}>Forgot PIN?</button>
                  <a className="link" href="#/dashboard">Explore the demo</a>
                </div>
              </form>
            ) : (
              <div className="auth-pane" key="none">
                <h1>Sign in</h1>
                <p className="muted">There's no Centimo account on this device yet. Your account lives on the phone or computer where you created it.</p>
                <button className="btn lg block" onClick={() => go('up')}>Create an account <ArrowRight size={18} /></button>
                <a className="btn lg block ghost" href="#/dashboard"><Sparkles size={18} /> Explore the demo store</a>
              </div>
            )
          ) : (
            <form onSubmit={signUp} noValidate className="auth-pane" key="up">
              <h1>Create your account</h1>
              <p className="muted">Free while we pilot. Takes about a minute.</p>
              <label className={`field ${tried && upErrors.name ? 'invalid' : ''}`}><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Juan dela Cruz" />{tried && upErrors.name && <small className="req">Required</small>}</label>
              <label className={`field ${tried && upErrors.contact ? 'invalid' : ''}`}><span>Mobile number or email</span><input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" placeholder="09XX XXX XXXX" />{tried && upErrors.contact && <small className="req">Required</small>}</label>
              <div className="auth-two">
                <label className={`field ${tried && upErrors.p1 ? 'invalid' : ''}`}><span>PIN (4–6 digits)</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={p1} onChange={(e) => setP1(e.target.value.replace(/\D/g, ''))} />{tried && p1Err && <small className="req">{p1Err}</small>}</label>
                <label className={`field ${tried && upErrors.p2 ? 'invalid' : ''}`}><span>Confirm PIN</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={p2} onChange={(e) => setP2(e.target.value.replace(/\D/g, ''))} />{tried && upErrors.p2 && <small className="req">PINs don't match</small>}</label>
              </div>
              <PinMeter pin={p1} />
              <label className={`check-row ${tried && upErrors.agree ? 'req' : ''}`}><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I understand Centimo will never ask for my PIN, OTP or password by text, call or chat.</label>
              <button className="btn lg block">Create account <ArrowRight size={18} /></button>
              <p className="fine"><BadgeCheck size={15} /> Next: your business, an optional ID check and linking a bank or e-wallet.</p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

function PinMeter({ pin }: { pin: string }) {
  const level = !pin ? 0 : pinProblem(pin) ? 1 : pin.length >= 6 ? 3 : 2;
  const label = ['', 'Too easy to guess', 'Good', 'Strong'][level];
  return (
    <div className="pin-meter" aria-live="polite">
      {[1, 2, 3].map((i) => <i key={i} className={i <= level ? 'on' : ''} />)}
      <small>{label}</small>
    </div>
  );
}
