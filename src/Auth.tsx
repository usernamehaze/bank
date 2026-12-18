import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRestore } from './components/Backup';
import { ArrowLeft, BadgeCheck, Building2, Eye, EyeOff, Landmark, Languages, Lock, ShieldCheck, Sparkles, Store, WifiOff } from 'lucide-react';
import { useStore } from './lib/store';
import { emptyState, seedState } from './lib/seed';
import { seedBank } from './lib/bank';
import { today } from './lib/format';
import { useBank } from './lib/bankStore';
import { hashPin, makeSalt, pinProblem, verifyPin } from './lib/account';

export type Role = 'business' | 'bank';
type Mode = 'in' | 'up';

const query = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '');
const norm = (s = '') => (/@/.test(s) ? s.trim().toLowerCase() : s.replace(/\D/g, '').replace(/^63/, '0'));

/** Shared demo logins, shown on the sign-in card, so anyone can try both sides without owning a business or a bank. */
export const DEMO_LOGIN = {
  business: { contact: 'demo@centimo.app', pin: '4826', name: 'Rosa Dela Cruz' },
  bank: { contact: 'officer@centimo.app', pin: '4826', name: 'Demo Officer' },
  manager: { contact: 'manager@centimo.app', pin: '4826', name: 'Demo Manager' },
  /** A business account with nothing in it: no sales, no customers, no alerts. */
  empty: { contact: 'new@centimo.app', pin: '4826', name: 'Juan Dela Cruz' },
} as const;
type DemoKind = keyof typeof DEMO_LOGIN;
const DEMO_BANK = [DEMO_LOGIN.bank.contact, DEMO_LOGIN.manager.contact].map((c) => c.toLowerCase());

const COPY = {
  business: {
    inTitle: 'Sign in', upTitle: 'Create account',
    inHead: <>Welcome <em>back!</em></>, inText: 'Your sales, books and scam alerts are right where you left them.',
    upHead: <>Every centimo <em>counts.</em></>, upText: 'Books, taxes, loans and scam protection for your business, in one app.',
    points: [[Lock, 'Nothing leaves your phone until you share'], [WifiOff, 'Works offline'], [Languages, 'Catches scams in English, Tagalog & Hiligaynon']] as const,
    next: ['Business info', 'Verify ID', 'Link funding', 'Review'],
    contactLabel: 'Mobile number or email',
  },
  bank: {
    inTitle: 'Staff sign in', upTitle: 'Register staff',
    inHead: <>Welcome <em>back!</em></>, inText: 'Your review queue, collections and early warnings are waiting.',
    upHead: <>Lend with <em>clarity.</em></>, upText: 'Applications backed by real daily records, explainable scores and early warnings.',
    points: [[Building2, 'For banks, co-ops & lenders'], [ShieldCheck, 'Member scam protection'], [Lock, 'Staff PIN lock']] as const,
    next: ['Institution', 'Verify staff', 'Lending setup', 'Review'],
    contactLabel: 'Work email or mobile',
  },
};

/**
 * #/login and #/signup (and the bank workspace's sign-in): one card, two forms.
 * Switching between them runs a diagonal curtain: the dark panel sweeps across the card, then lifts on the other side.
 */
export default function Auth({ initialRole, initialMode }: { initialRole?: Role; initialMode?: Mode } = {}) {
  const { state, update, reset, replace } = useStore();
  const { bank, setBank } = useBank();
  const [role, setRole] = useState<Role>(() => initialRole ?? (query().get('as') === 'bank' ? 'bank' : 'business'));
  const [mode, setMode] = useState<Mode>(() => initialMode ?? (window.location.hash.startsWith('#/signup') ? 'up' : 'in'));
  const c = COPY[role];

  // Follow the address when it changes to #/login or #/signup while this card is open (links, back button).
  useEffect(() => {
    const on = () => {
      const h = window.location.hash;
      if (h.startsWith('#/signup')) setMode('up'); else if (h.startsWith('#/login')) setMode('in');
      if (/^#\/(login|signup)/.test(h)) setRole(h.includes('as=bank') ? 'bank' : 'business');
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Keep the address in step without re-routing the page.
  useEffect(() => {
    if (!/^#\/(login|signup)/.test(window.location.hash)) return;
    const h = `#/${mode === 'in' ? 'login' : 'signup'}${role === 'bank' ? '?as=bank' : ''}`;
    if (window.location.hash !== h) history.replaceState(null, '', h);
  }, [mode, role]);

  const loginRef = useRef<HTMLElement>(null);
  const regRef = useRef<HTMLElement>(null);
  useEffect(() => {
    loginRef.current?.toggleAttribute('inert', mode === 'up');
    regRef.current?.toggleAttribute('inert', mode === 'in');
  }, [mode]);

  // ----- sign in -----
  const saved = role === 'bank' ? { hash: bank.pinHash, salt: bank.pinSalt, contact: bank.contact } : { hash: state.account.pinHash, salt: state.account.pinSalt, contact: state.account.contact };
  const [who, setWho] = useState('');
  useEffect(() => { setWho(saved.hash ? saved.contact ?? '' : ''); setPin(''); setErr(''); }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const fail = (m: string) => { setErr(m); setShake(true); window.setTimeout(() => setShake(false), 450); };
  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    // A demo login works whichever tab is selected.
    const demo = (Object.keys(DEMO_LOGIN) as DemoKind[]).find((k) => norm(who) === norm(DEMO_LOGIN[k].contact));
    if (demo && pin === DEMO_LOGIN[demo].pin) return demoSignIn(demo);
    if (demo) { setPin(''); return fail(`The demo PIN is ${DEMO_LOGIN[demo].pin}.`); }
    if (!saved.hash) return fail(role === 'bank' ? 'There is no staff account on this device yet. Register, or explore the demo workspace.' : 'There is no business account on this device yet. Create one, or explore the demo.');
    if (!who.trim()) return fail(`Enter your ${c.contactLabel.toLowerCase()}.`);
    if (saved.contact && norm(who) !== norm(saved.contact)) return fail('That doesn’t match the account on this device.');
    if (pin.length < 4) return fail('Enter your 4–6 digit PIN.');
    setBusy(true);
    const ok = await verifyPin(pin, saved.salt, saved.hash);
    setBusy(false);
    if (!ok) { setPin(''); return fail('That PIN is not right. Try again.'); }
    if (role === 'bank') { setBank((s) => ({ ...s, locked: false })); window.location.hash = bank.setup ? '#/bank' : '#/bank/setup'; }
    else { update((s) => ({ ...s, ui: { ...s.ui, locked: false } })); window.location.hash = '#/dashboard'; }
  };
  /**
   * Demo login. If this device already holds that demo account, sign straight back in and keep what was changed;
   * otherwise load its data fresh (sample store, empty store or demo bank) with the demo PIN.
   */
  const demoSignIn = async (kind: DemoKind) => {
    const d = DEMO_LOGIN[kind];
    const isBank = kind === 'bank' || kind === 'manager';
    const staffRole = kind === 'manager' ? 'Branch manager' : 'Loan officer';
    setRole(isBank ? 'bank' : 'business');
    const current = isBank ? { hash: bank.pinHash, contact: bank.contact } : { hash: state.account.pinHash, contact: state.account.contact };
    if (current.hash && norm(current.contact) === norm(d.contact)) {
      if (isBank) { setBank((b) => ({ ...b, locked: false, setup: true, role: staffRole })); window.location.hash = '#/bank'; }
      else { update((s) => ({ ...s, ui: { ...s.ui, locked: false } })); window.location.hash = '#/dashboard'; }
      return;
    }
    // Switching between the two demo bank logins keeps the demo loan book; only who is signed in changes.
    if (isBank && current.hash && DEMO_BANK.includes(norm(current.contact))) {
      setBank((b) => ({ ...b, officer: d.name, contact: d.contact, role: staffRole, locked: false, setup: true }));
      window.location.hash = '#/bank';
      return;
    }
    if (current.hash && !confirm('Signing in to the demo replaces the account saved on this device with sample data. Continue?')) return;
    setBusy(true);
    const salt = makeSalt();
    const hash = await hashPin(d.pin, salt);
    setBusy(false);
    if (isBank) {
      setBank(() => ({ ...seedBank(today()), officer: d.name, contact: d.contact, role: staffRole, pinSalt: salt, pinHash: hash, setup: true, locked: false, branch: 'Iloilo City main', instType: 'Rural bank', reminderLang: 'hil' }));
      window.location.hash = '#/bank';
      return;
    }
    const empty = kind === 'empty';
    const s = empty ? emptyState({ businessName: 'My Store', owner: d.name, location: 'Iloilo City', businessType: 'Sari-sari store' }) : seedState();
    replace({
      ...s,
      account: empty
        ? { ...s.account, name: d.name, contact: d.contact, pinSalt: salt, pinHash: hash, kyc: { status: 'none' }, funding: [], referralCode: 'NEW-4826' }
        : { ...s.account, name: d.name, contact: d.contact, pinSalt: salt, pinHash: hash },
      ui: { ...s.ui, locked: false, tour: undefined },
    });
    window.location.hash = '#/dashboard';
  };
  const restore = useRestore((kind) => { window.location.hash = kind === 'bank' ? '#/bank' : '#/dashboard'; });
  const fillDemo = (kind: DemoKind) => { const d = DEMO_LOGIN[kind]; setWho(d.contact); setPin(d.pin); setErr(''); };
  const forgot = () => {
    if (!confirm('Forgot your PIN? For your safety, the only way back in is to erase what is saved on this device. Erase it now?')) return;
    if (role === 'bank') setBank((s) => ({ ...s, pinHash: undefined, pinSalt: undefined, contact: undefined, setup: false, locked: false }));
    else reset();
    switchTo('up');
  };
  const demo = () => {
    if (role === 'bank') { setBank((s) => ({ ...s, officer: s.officer || 'Demo Officer', setup: true, locked: false })); window.location.hash = '#/bank'; }
    else window.location.hash = '#/dashboard';
  };

  // ----- register -----
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [p1, setP1] = useState('');
  const [show2, setShow2] = useState(false);
  const [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const p1Err = pinProblem(p1);
  const bad = { name: !name.trim(), contact: !contact.trim(), p1: !!p1Err, agree: !agree };
  const register = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(bad).some(Boolean)) return;
    const existing = role === 'bank' ? bank.pinHash : state.account.pinHash;
    if (existing && !confirm(`There is already a ${role === 'bank' ? 'staff' : 'Centimo'} account on this device. Replace it?`)) return;
    const salt = makeSalt();
    const hash = await hashPin(p1, salt);
    if (role === 'bank') {
      setBank((s) => ({ ...s, officer: name.trim(), contact: contact.trim(), pinSalt: salt, pinHash: hash, locked: false, setup: false, staffIdLast4: undefined, verifiedAt: undefined, tour: undefined }));
      window.location.hash = '#/bank/setup';
      return;
    }
    const code = `${name.trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'CENT'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    update((s) => ({
      ...s,
      profile: { ...s.profile, owner: name.trim() },
      account: { ...s.account, name: name.trim(), contact: contact.trim(), pinSalt: salt, pinHash: hash, kyc: { status: 'none' }, funding: [], referralCode: code },
      ui: { ...s.ui, locked: false, tour: undefined },
    }));
    window.location.hash = '#/setup?from=signup';
  };

  const switchTo = (m: Mode) => { setMode(m); setErr(''); setTried(false); };

  return (
    <div className={`auth3 role-${role}`}>
      <header className="auth3-top">
        <a href="#/" className="auth3-back"><ArrowLeft size={16} /> Back to website</a>
        <img src="brand/centimo/split-coin-intro-mark.svg" alt="Centimo" width={36} height={36} />
      </header>

      <main className={`auth3-card ${mode === 'up' ? 'active' : ''}`}>
        <div className="curve c1" aria-hidden="true" />
        <div className="curve c2" aria-hidden="true" />
        <div key={`${mode}-${role}`} className="wipe" aria-hidden="true" />

        {/* ---------- Sign in ---------- */}
        <section className="form-box login" aria-label="Sign in" ref={loginRef}>
          <RoleSwitch role={role} setRole={setRole} />
          <h1 className="form-title">{c.inTitle}</h1>
          <form onSubmit={signIn} noValidate>
            <Floating id="in-who" label={c.contactLabel} value={who} onChange={(v) => { setWho(v); setErr(''); }} autoComplete="username" />
            <Floating id="in-pin" label="PIN" value={pin} onChange={(v) => { setPin(v.replace(/\D/g, '').slice(0, 6)); setErr(''); }} type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" className={shake ? 'shake' : ''}
              end={<button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide PIN' : 'Show PIN'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
            <p className="auth3-err" role="alert">{err}</p>
            <button className="btn-submit" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
            <div className="auth3-links">
              {saved.hash ? <button type="button" className="link" onClick={forgot}>Forgot PIN?</button> : <span />}
              <button type="button" className="link" onClick={demo}><Sparkles size={14} /> {role === 'bank' ? 'Explore the demo workspace' : 'Explore the demo'}</button>
            </div>
            <p className="switch-row">Don’t have an account? <button type="button" className="switch-btn" onClick={() => switchTo('up')}>Sign up</button></p>
            <div className="demo-login">
              {role === 'bank' ? (
                <>
                  <div><span><b>Loan officer</b> {DEMO_LOGIN.bank.contact}</span><button type="button" className="link" onClick={() => fillDemo('bank')}>Fill in</button></div>
                  <div><span><b>Bank manager</b> {DEMO_LOGIN.manager.contact}</span><button type="button" className="link" onClick={() => fillDemo('manager')}>Fill in</button></div>
                </>
              ) : (
                <>
                  <div><span><b>Sample data</b> {DEMO_LOGIN.business.contact}</span><button type="button" className="link" onClick={() => fillDemo('business')}>Fill in</button></div>
                  <div><span><b>Empty account</b> {DEMO_LOGIN.empty.contact}</span><button type="button" className="link" onClick={() => fillDemo('empty')}>Fill in</button></div>
                </>
              )}
              <small>PIN {DEMO_LOGIN[role].pin} for both</small>
            </div>
            <p className="restore-row">New phone? <button type="button" className="link" onClick={restore.pick}>Restore from a backup</button></p>
            {restore.el}
          </form>
        </section>

        <aside className="info-content login" aria-hidden={mode === 'up'}>
          <span className="info-chip">{role === 'bank' ? <Landmark size={13} /> : <Store size={13} />} Centimo for {role === 'bank' ? 'Banks' : 'Business'}</span>
          <h2 className="gold-heading">{c.inHead}</h2>
          <p className="info-copy">{c.inText}</p>
          <ul className="info-points">{c.points.map(([Icon, t]) => <li key={t}><Icon size={14} /> {t}</li>)}</ul>
        </aside>

        {/* ---------- Register ---------- */}
        <section className="form-box register" aria-label="Create account" ref={regRef}>
          <RoleSwitch role={role} setRole={setRole} />
          <h1 className="form-title">{c.upTitle}</h1>
          <form onSubmit={register} noValidate>
            <Floating id="up-name" label="Full name" value={name} onChange={setName} autoComplete="name" invalid={tried && bad.name} />
            <Floating id="up-contact" label={c.contactLabel} value={contact} onChange={setContact} autoComplete={role === 'bank' ? 'email' : 'tel'} invalid={tried && bad.contact} />
            <Floating id="up-pin" label={role === 'bank' ? 'Staff PIN (4–6 digits)' : 'PIN (4–6 digits)'} value={p1} onChange={(v) => setP1(v.replace(/\D/g, '').slice(0, 6))} type={show2 ? 'text' : 'password'} inputMode="numeric" autoComplete="new-password" invalid={tried && bad.p1}
              end={<button type="button" className="eye" onClick={() => setShow2((s) => !s)} aria-label={show2 ? 'Hide PIN' : 'Show PIN'}>{show2 ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
            <PinMeter pin={p1} error={tried ? p1Err : null} />
            <label className={`agree ${tried && bad.agree ? 'req' : ''}`}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>{role === 'bank' ? 'My institution allows me to use this workspace.' : 'I know Centimo never asks for my PIN or OTP by text, call or chat.'}</span>
            </label>
            <button className="btn-submit">Create account</button>
            <p className="switch-row">Already have an account? <button type="button" className="switch-btn" onClick={() => switchTo('in')}>Sign in</button></p>
          </form>
        </section>

        <aside className="info-content register" aria-hidden={mode === 'in'}>
          <span className="info-chip">{role === 'bank' ? <Landmark size={13} /> : <Store size={13} />} Centimo for {role === 'bank' ? 'Banks' : 'Business'}</span>
          <h2 className="gold-heading">{c.upHead}</h2>
          <p className="info-copy">{c.upText}</p>
          <div className="info-steps"><small>Next, 4 quick steps</small><ol>{c.next.map((s) => <li key={s}>{s}</li>)}</ol></div>
        </aside>
      </main>

      <p className="auth3-foot"><BadgeCheck size={14} /> PINs are stored only as a salted hash on this device. Centimo never asks for your PIN or OTP.</p>
    </div>
  );
}

function RoleSwitch({ role, setRole }: { role: Role; setRole: (r: Role) => void }) {
  return (
    <div className={`role-switch ${role}`} role="radiogroup" aria-label="Account type">
      <i aria-hidden="true" />
      <button type="button" role="radio" aria-checked={role === 'business'} onClick={() => setRole('business')}><Store size={15} /> Business</button>
      <button type="button" role="radio" aria-checked={role === 'bank'} onClick={() => setRole('bank')}><Landmark size={15} /> Bank / lender</button>
    </div>
  );
}

function Floating({ id, label, value, onChange, type = 'text', inputMode, autoComplete, invalid, end, className = '' }: {
  id: string; label: string; value: string; onChange: (v: string) => void; type?: string; inputMode?: 'numeric' | 'text'; autoComplete?: string; invalid?: boolean; end?: ReactNode; className?: string;
}) {
  return (
    <div className={`input-box ${invalid ? 'invalid' : ''} ${className}`}>
      <input id={id} type={type} inputMode={inputMode} placeholder=" " value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-invalid={invalid || undefined} />
      <label htmlFor={id}>{label}</label>
      {end}
    </div>
  );
}

function PinMeter({ pin, error }: { pin: string; error: string | null }) {
  const level = !pin ? 0 : pinProblem(pin) ? 1 : pin.length >= 6 ? 3 : 2;
  const label = error ?? ['Avoid birthdays and 1234', 'Too easy to guess', 'Good', 'Strong'][level];
  return (
    <div className={`pin-meter3 l${level} ${error ? 'err' : ''}`} aria-live="polite">
      {[1, 2, 3].map((i) => <i key={i} className={i <= level ? 'on' : ''} />)}
      <small>{label}</small>
    </div>
  );
}
