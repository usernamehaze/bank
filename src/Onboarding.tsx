import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Check, CreditCard, Database, Landmark, Loader2, LogIn, ShieldCheck, Smartphone, Sparkles, UserPlus } from 'lucide-react';
import { useStore } from './lib/store';
import { emptyState, seedState } from './lib/seed';
import { JURISDICTIONS } from './lib/jurisdictions';
import { hashPin, makeSalt, pinProblem, verifyPin } from './lib/account';
import { uid } from './lib/format';
import type { Account, AppState, FundingSource } from './lib/types';

const INDUSTRIES = ['Retail & food', 'Sari-sari store', 'Food & drinks / carinderia', 'Online selling', 'Services (salon, repair, laundry)', 'Agriculture & fishing', 'Transport & delivery', 'Construction & trades', 'Professional services', 'Manufacturing', 'Other'];
const LEGAL = ['Sole proprietor', 'Partnership', 'Corporation', 'Cooperative', 'Freelancer / self-employed', 'Not registered yet'];
const ROLES = ['Owner', 'Bookkeeper or accountant', 'Manager', 'Family member helping out'];
const EMPLOYEES = ['Just the owner', '2–5', '6–10', '11–50', 'More than 50'];
export const ID_TYPES = ['National ID (PhilSys)', "Driver's licence", 'Passport', 'UMID', 'Postal ID', "Voter's ID", 'PRC ID', 'Other government ID'];
export const FUNDING_KINDS = [
  { id: 'bank', label: 'Bank account', icon: Landmark, hint: 'Savings or current account', field: 'Last 4 digits of the account number' },
  { id: 'card', label: 'Debit card', icon: CreditCard, hint: 'Visa, Mastercard or local card', field: 'Last 4 digits of the card' },
  { id: 'ewallet', label: 'Mobile wallet', icon: Smartphone, hint: 'Any e-wallet on your phone', field: 'Last 4 digits of the wallet number' },
] as const;
const READY_STEPS = ['Securing your account with your PIN', 'Setting up your chart of accounts', 'Preparing your tax calendar', 'Turning on scam & phishing protection', 'Personalising your home page'];
const STEPS = ['Account', 'Business', 'Identity', 'Funding'] as const;

type Biz = { businessName: string; industry: string; legalType: string; role: string; employees: string; country: string; location: string };

const newReferral = (n: string) => `${(n.trim().split(/\s+/)[0] || 'CENT').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'CENT'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

export function Stepper({ step }: { step: number }) {
  return (
    <ol className="stepper" aria-label="Setup steps">
      {STEPS.map((s, i) => (
        <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>
          <span>{i < step ? <Check size={14} /> : i + 1}</span><b>{s}</b>
        </li>
      ))}
    </ol>
  );
}

export default function Onboarding() {
  const { state, replace } = useStore();
  const hasPin = !!state.account.pinHash;
  const [step, setStep] = useState(() => (hasPin && window.location.hash.includes('from=signup') ? 1 : 0));
  const [mode, setMode] = useState<'register' | 'login'>(hasPin ? 'login' : 'register');
  const [tried, setTried] = useState(false);

  // Step 1: account
  const [name, setName] = useState(state.account.name || state.profile.owner);
  const [contact, setContact] = useState(state.account.contact);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [loginErr, setLoginErr] = useState('');
  // Step 2: business
  const [biz, setBiz] = useState<Biz>({
    businessName: state.profile.businessName, industry: state.profile.industry ?? '', legalType: state.profile.legalType ?? '',
    role: state.profile.role ?? '', employees: state.profile.employees ?? '', country: state.tax.country ?? 'PH', location: state.profile.location,
  });
  const [data, setData] = useState<'keep' | 'demo' | 'fresh'>('keep');
  // Step 3: identity (only the type and last 4 digits are kept)
  const [kyc, setKyc] = useState<Account['kyc']>(hasPin ? state.account.kyc : { status: 'none' });
  const [idType, setIdType] = useState(hasPin ? state.account.kyc.idType ?? '' : '');
  const [idNumber, setIdNumber] = useState('');
  const [dob, setDob] = useState('');
  const [verifying, setVerifying] = useState(false);
  // Step 4: funding
  const [funding, setFunding] = useState<FundingSource[]>(hasPin ? state.account.funding : []);
  const [kind, setKind] = useState<FundingSource['kind']>('bank');
  const [provider, setProvider] = useState('');
  const [last4, setLast4] = useState('');

  const [phase, setPhase] = useState<'steps' | 'ready'>('steps');
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (phase !== 'ready' || done >= READY_STEPS.length) return;
    const t = window.setTimeout(() => setDone((d) => d + 1), 600);
    return () => clearTimeout(t);
  }, [phase, done]);

  const next = () => { setTried(false); setStep((s) => s + 1); window.scrollTo(0, 0); };

  // ---- Step 1 ----
  const pinErr = pin ? pinProblem(pin) : hasPin ? null : 'Choose a PIN.';
  const accountMissing = !name.trim() || !contact.trim() || !!pinErr || (!!pin && pin !== pin2);
  const submitAccount = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (mode === 'login') {
      if (await verifyPin(pin, state.account.pinSalt, state.account.pinHash)) { setPin(''); next(); }
      else setLoginErr('That PIN is not right. Try again.');
      return;
    }
    if (!accountMissing) next();
  };

  // ---- Step 2 ----
  const bizRequired: (keyof Biz)[] = ['businessName', 'industry', 'legalType', 'role', 'country'];
  const bizMissing = bizRequired.filter((k) => !biz[k].trim());
  const setB = (k: keyof Biz) => (e: { target: { value: string } }) => setBiz({ ...biz, [k]: e.target.value });
  const bErr = (k: keyof Biz) => tried && !biz[k].trim();

  // ---- Step 3 ----
  const idDigits = idNumber.replace(/[^0-9a-z]/gi, '');
  const adult = (() => { if (!dob) return false; const d = new Date(dob); const t = new Date(); t.setFullYear(t.getFullYear() - 18); return d <= t; })();
  const kycMissing = !idType || idDigits.length < 6 || !adult;
  const verify = () => {
    setTried(true);
    if (kycMissing) return;
    setVerifying(true);
    window.setTimeout(() => {
      setVerifying(false);
      setKyc({ status: 'verified', idType, idLast4: idDigits.slice(-4).toUpperCase(), verifiedAt: new Date().toISOString() });
      setIdNumber('');
    }, 1400);
  };

  // ---- Step 4 ----
  const fk = FUNDING_KINDS.find((k) => k.id === kind)!;
  const addFunding = () => {
    setTried(true);
    if (!provider.trim() || !/^\d{4}$/.test(last4)) return;
    setFunding((f) => [...f, { id: uid(), kind, provider: provider.trim(), last4, primary: f.length === 0 }]);
    setProvider(''); setLast4(''); setTried(false);
  };

  const finish = async () => {
    const profile = { businessName: biz.businessName.trim(), owner: name.trim(), industry: biz.industry, legalType: biz.legalType, role: biz.role, employees: biz.employees, location: biz.location.trim(), businessType: biz.industry };
    const country = biz.country;
    const nj = JURISDICTIONS.find((j) => j.code === country);
    let pinFields: Pick<Account, 'pinHash' | 'pinSalt'> = { pinHash: state.account.pinHash, pinSalt: state.account.pinSalt };
    if (mode === 'register' && pin) { const salt = makeSalt(); pinFields = { pinSalt: salt, pinHash: await hashPin(pin, salt) }; }
    const account = (base: AppState): Account => ({ ...base.account, name: name.trim(), contact: contact.trim(), ...pinFields, kyc, funding, referralCode: hasPin ? base.account.referralCode : newReferral(name) });
    let next: AppState;
    if (data === 'fresh') next = emptyState(profile, country);
    else if (data === 'demo') {
      const s = seedState();
      next = { ...s, profile: { ...s.profile, ...profile }, tax: { ...s.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset } };
    } else next = {
      ...state, profile: { ...state.profile, ...profile },
      tax: state.tax.country === country ? state.tax : { ...state.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset },
    };
    replace({ ...next, account: account(next), ui: { ...next.ui, locked: false } });
    setPhase('ready');
  };

  if (phase === 'ready') {
    const finished = done >= READY_STEPS.length;
    return (
      <div className="onboard">
        <div className="onboard-card ready">
          <img className="ready-logo" src={`brand/centimo/split-coin-intro-${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}.svg`} alt="Centimo" />
          <h1>{finished ? `You're all set, ${name.trim().split(' ')[0]}!` : 'Getting everything ready'}</h1>
          <p className="muted">{finished ? `${biz.businessName} is ready to go.` : 'This only takes a moment.'}</p>
          <ul className="ready-list">
            {READY_STEPS.map((s, i) => (
              <li key={s} className={i < done ? 'done' : i === done ? 'now' : ''}>
                <span>{i < done ? <Check size={16} /> : i === done ? <Loader2 size={16} className="spin" /> : null}</span>{s}
              </li>
            ))}
          </ul>
          <a className={`btn lg block ${finished ? '' : 'disabled'}`} href="#/dashboard" aria-disabled={!finished} onClick={(e) => !finished && e.preventDefault()}>Let's go</a>
        </div>
      </div>
    );
  }

  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="row-between">
          {step === 0
            ? <a href={hasPin ? '#/' : '#/dashboard'} className="link onboard-back"><ArrowLeft size={16} /> {hasPin ? 'Back to website' : 'Back to the app'}</a>
            : <button type="button" className="link onboard-back" onClick={() => { setTried(false); setStep((s) => s - 1); }}><ArrowLeft size={16} /> Back</button>}
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={40} height={40} />
        </div>
        <Stepper step={step} />

        {step === 0 && (
          <form onSubmit={submitAccount} noValidate className="onboard-step">
            <div className="seg">
              <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setLoginErr(''); setPin(''); }}><UserPlus size={15} /> Create account</button>
              <button type="button" className={mode === 'login' ? 'on' : ''} disabled={!hasPin} title={hasPin ? undefined : 'No account on this device yet'} onClick={() => { setMode('login'); setPin(''); }}><LogIn size={15} /> Log in</button>
            </div>
            {mode === 'login' ? (
              <>
                <h1>Welcome back{state.account.name ? `, ${state.account.name.split(' ')[0]}` : ''}</h1>
                <p className="muted">Enter your PIN to edit your setup.</p>
                <label className={`field ${loginErr ? 'invalid' : ''}`}><span>PIN</span>
                  <input type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setLoginErr(''); }} autoFocus />
                  {loginErr && <small className="req">{loginErr}</small>}
                </label>
                <button className="btn lg block">Log in</button>
              </>
            ) : (
              <>
                <h1>Create your Centimo account</h1>
                <p className="muted">Your account stays on this device. Your PIN locks the app, and only a scrambled copy of it is saved.</p>
                <div className="onboard-grid">
                  <label className={`field ${tried && !name.trim() ? 'invalid' : ''}`}><span>Your name *</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />{tried && !name.trim() && <small className="req">Required</small>}</label>
                  <label className={`field ${tried && !contact.trim() ? 'invalid' : ''}`}><span>Mobile number or email *</span><input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" placeholder="09XX XXX XXXX" />{tried && !contact.trim() && <small className="req">Required</small>}</label>
                  <label className={`field ${tried && pinErr ? 'invalid' : ''}`}><span>{hasPin ? 'New PIN (leave blank to keep yours)' : 'Choose a 4–6 digit PIN *'}</span>
                    <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
                    {tried && pinErr ? <small className="req">{pinErr}</small> : <small>Avoid birthdays and 1234.</small>}
                  </label>
                  <label className={`field ${tried && pin && pin !== pin2 ? 'invalid' : ''}`}><span>Confirm PIN{pin ? ' *' : ''}</span>
                    <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} disabled={!pin} />
                    {tried && pin && pin !== pin2 && <small className="req">PINs don't match</small>}
                  </label>
                </div>
                <p className="fine"><ShieldCheck size={15} /> Centimo will never ask for your PIN, OTP or password by text, call or chat.</p>
                <button className="btn lg block">Next</button>
              </>
            )}
          </form>
        )}

        {step === 1 && (
          <form className="onboard-step" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!bizMissing.length) next(); }} noValidate>
            <h1>Here's what we have so far</h1>
            <p className="muted">Tell us about your business so we can set up your books, taxes and protection. You can change this any time.</p>
            <div className="onboard-grid">
              <label className={`field ${bErr('businessName') ? 'invalid' : ''}`}><span>Business name *</span><input value={biz.businessName} onChange={setB('businessName')} />{bErr('businessName') && <small className="req">Required</small>}</label>
              <label className={`field ${bErr('industry') ? 'invalid' : ''}`}><span>Industry *</span>
                <select value={biz.industry} onChange={setB('industry')}><option value="">Select…</option>{INDUSTRIES.map((x) => <option key={x}>{x}</option>)}</select>{bErr('industry') && <small className="req">Required</small>}</label>
              <label className={`field ${bErr('legalType') ? 'invalid' : ''}`}><span>Business type *</span>
                <select value={biz.legalType} onChange={setB('legalType')}><option value="">Select…</option>{LEGAL.map((x) => <option key={x}>{x}</option>)}</select>{bErr('legalType') && <small className="req">Required</small>}</label>
              <label className={`field ${bErr('role') ? 'invalid' : ''}`}><span>Your role *</span>
                <select value={biz.role} onChange={setB('role')}><option value="">Select…</option>{ROLES.map((x) => <option key={x}>{x}</option>)}</select>{bErr('role') && <small className="req">Required</small>}</label>
              <label className="field"><span>Employees</span>
                <select value={biz.employees} onChange={setB('employees')}><option value="">Select…</option>{EMPLOYEES.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className="field"><span>Country (for taxes) *</span>
                <select value={biz.country} onChange={setB('country')}>{JURISDICTIONS.map((j) => <option key={j.code} value={j.code}>{j.name}</option>)}</select></label>
              <label className="field span-2"><span>City / town</span><input value={biz.location} onChange={setB('location')} placeholder="e.g. Jaro, Iloilo City" /></label>
            </div>
            <fieldset className="onboard-data">
              <legend>Your data</legend>
              {([
                ['keep', Check, 'Keep what I have', 'Only update the details above.'],
                ['demo', Sparkles, 'Explore with sample data', 'Six months of a demo store, so every screen has something to show.'],
                ['fresh', Database, 'Start fresh', 'Empty books. Clears everything saved on this device.'],
              ] as const).map(([id, Icon, title, sub]) => (
                <label key={id} className={`option-card ${data === id ? 'on' : ''}`}>
                  <input type="radio" name="data" checked={data === id} onChange={() => setData(id)} />
                  <Icon size={18} /><span><b>{title}</b><small>{sub}</small></span>
                </label>
              ))}
            </fieldset>
            {tried && bizMissing.length > 0 && <p className="req">Fill in the required fields marked * to continue.</p>}
            <button className="btn lg block">Next</button>
          </form>
        )}

        {step === 2 && (
          <div className="onboard-step">
            <h1>Verify your identity</h1>
            <p className="muted">Lenders need to know it's really you before they can look at your reports. We keep only the ID type and its last 4 characters.</p>
            {kyc.status === 'verified' ? (
              <div className="kyc-done"><BadgeCheck size={30} /><div><b>Identity verified</b><small className="muted">{kyc.idType} ending {kyc.idLast4}</small></div>
                <button type="button" className="link" onClick={() => setKyc({ status: 'none' })}>Use a different ID</button></div>
            ) : (
              <div className="onboard-grid">
                <label className={`field ${tried && !idType ? 'invalid' : ''}`}><span>ID type *</span>
                  <select value={idType} onChange={(e) => setIdType(e.target.value)}><option value="">Select…</option>{ID_TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label className={`field ${tried && idDigits.length < 6 ? 'invalid' : ''}`}><span>ID number *</span>
                  <input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} autoComplete="off" />
                  <small>{tried && idDigits.length < 6 ? <span className="req">Enter the number on your ID</span> : 'Only the last 4 characters are saved.'}</small></label>
                <label className={`field ${tried && !adult ? 'invalid' : ''}`}><span>Date of birth *</span>
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />{tried && !adult && <small className="req">You need to be 18 or older</small>}</label>
                <div className="field kyc-verify"><span>&nbsp;</span>
                  <button type="button" className="btn" onClick={verify} disabled={verifying}>{verifying ? <><Loader2 size={16} className="spin" /> Checking…</> : <><BadgeCheck size={16} /> Verify</>}</button></div>
              </div>
            )}
            <p className="fine"><ShieldCheck size={15} /> Demo: no ID is sent anywhere. In a live version this step would use a licensed identity-check provider.</p>
            <div className="row-between onboard-actions">
              <button type="button" className="link" onClick={next}>Skip for now</button>
              <button type="button" className="btn lg" onClick={next} disabled={kyc.status !== 'verified'}>Next</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="onboard-step">
            <h1>Link a funding source</h1>
            <p className="muted">Where money comes in and goes out. We save the name and last 4 digits only, never full numbers, PINs or passwords.</p>
            {funding.length > 0 && (
              <ul className="funding-list">
                {funding.map((f) => {
                  const K = FUNDING_KINDS.find((k) => k.id === f.kind)!;
                  return (
                    <li key={f.id}><span className="fs-icon"><K.icon size={18} /></span><span><b>{f.provider}</b><small className="muted">{K.label} •••• {f.last4}</small></span>
                      {f.primary && <em className="chip">Primary</em>}
                      <button type="button" className="link" onClick={() => setFunding((xs) => { const rest = xs.filter((x) => x.id !== f.id); return rest.map((x, i) => ({ ...x, primary: f.primary ? i === 0 : x.primary })); })}>Remove</button></li>
                  );
                })}
              </ul>
            )}
            <div className="onboard-data">
              {FUNDING_KINDS.map((k) => (
                <label key={k.id} className={`option-card ${kind === k.id ? 'on' : ''}`}>
                  <input type="radio" name="kind" checked={kind === k.id} onChange={() => setKind(k.id)} />
                  <k.icon size={18} /><span><b>{k.label}</b><small>{k.hint}</small></span>
                </label>
              ))}
            </div>
            <div className="onboard-grid">
              <label className={`field ${tried && !provider.trim() ? 'invalid' : ''}`}><span>{kind === 'bank' ? 'Bank name' : kind === 'card' ? 'Issuing bank' : 'Wallet name'}</span><input value={provider} onChange={(e) => setProvider(e.target.value)} placeholder={kind === 'ewallet' ? 'e.g. my e-wallet' : 'e.g. my rural bank'} /></label>
              <label className={`field ${tried && !/^\d{4}$/.test(last4) ? 'invalid' : ''}`}><span>{fk.field}</span><input inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))} placeholder="1234" />{tried && !/^\d{4}$/.test(last4) && <small className="req">Enter exactly 4 digits</small>}</label>
            </div>
            <button type="button" className="btn ghost" onClick={addFunding}>+ Link {fk.label.toLowerCase()}</button>
            <div className="row-between onboard-actions">
              {funding.length ? <span /> : <button type="button" className="link" onClick={finish}>Skip for now</button>}
              <button type="button" className="btn lg" onClick={finish} disabled={!funding.length}>Finish setup</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
