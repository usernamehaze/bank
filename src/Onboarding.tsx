import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Check, CreditCard, Database, Landmark, Loader2, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { useStore } from './lib/store';
import { emptyState, seedState } from './lib/seed';
import { JURISDICTIONS } from './lib/jurisdictions';
import { uid } from './lib/format';
import type { Account, AppState, FundingSource } from './lib/types';
import Waves from './components/Waves';
import { Mascot } from './components/Mascot';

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
const STEPS = ['Information', 'Verification', 'Funding', 'Review'];

const STEP_MOOD = ['wave', 'think', 'happy', 'cheer'] as const;
const STEP_SAY = ['Hi! Tell me about your store.', 'Quick check that it’s really you.', 'Where does your money go in and out?', 'Almost done! Check it once.'];

type Biz = { businessName: string; industry: string; legalType: string; role: string; employees: string; country: string; location: string };

const newReferral = (n: string) => `${(n.trim().split(/\s+/)[0] || 'CENT').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5) || 'CENT'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

export function Stepper({ step, steps = STEPS }: { step: number; steps?: string[] }) {
  return (
    <ol className="stepper" aria-label="Setup steps">
      {steps.map((s, i) => (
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
  const [step, setStepRaw] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const setStep = (n: number | ((s: number) => number)) => setStepRaw((cur) => { const v = typeof n === 'function' ? n(cur) : n; setDir(v < cur ? 'back' : 'fwd'); return v; });
  const [tried, setTried] = useState(false);
  // The account (name, contact, PIN) is created on the sign-up card first.
  useEffect(() => { if (!hasPin) window.location.hash = '#/signup'; }, [hasPin]);
  const name = state.account.name || state.profile.owner;
  const contact = state.account.contact;
  // Step 1: information
  const fresh = window.location.hash.includes('from=signup');
  const [biz, setBiz] = useState<Biz>(fresh ? { businessName: '', industry: '', legalType: '', role: 'Owner', employees: '', country: state.tax.country ?? 'PH', location: '' } : {
    businessName: state.profile.businessName, industry: state.profile.industry ?? '', legalType: state.profile.legalType ?? '',
    role: state.profile.role ?? '', employees: state.profile.employees ?? '', country: state.tax.country ?? 'PH', location: state.profile.location,
  });
  const [data, setData] = useState<'keep' | 'demo' | 'fresh'>(fresh ? 'demo' : 'keep');
  // Step 2: verification (only the ID type and last 4 characters are kept)
  const [kyc, setKyc] = useState<Account['kyc']>(state.account.kyc ?? { status: 'none' });
  const [idType, setIdType] = useState(state.account.kyc?.idType ?? '');
  const [idNumber, setIdNumber] = useState('');
  const [dob, setDob] = useState('');
  const [verifying, setVerifying] = useState(false);
  // Step 3: funding
  const [funding, setFunding] = useState<FundingSource[]>(state.account.funding ?? []);
  const [kind, setKind] = useState<FundingSource['kind']>('bank');
  const [provider, setProvider] = useState('');
  const [last4, setLast4] = useState('');

  const [phase, setPhase] = useState<'steps' | 'ready'>('steps');
  useEffect(() => { window.scrollTo(0, 0); }, [phase]);
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (phase !== 'ready' || done >= READY_STEPS.length) return;
    const t = window.setTimeout(() => setDone((d) => d + 1), 600);
    return () => clearTimeout(t);
  }, [phase, done]);

  const next = () => { setTried(false); setStep((s) => s + 1); window.scrollTo(0, 0); };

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

  const finish = () => {
    const profile = { businessName: biz.businessName.trim(), owner: name.trim(), industry: biz.industry, legalType: biz.legalType, role: biz.role, employees: biz.employees, location: biz.location.trim(), businessType: biz.industry };
    const country = biz.country;
    const nj = JURISDICTIONS.find((j) => j.code === country);
    const account = (): Account => ({ ...state.account, kyc, funding, referralCode: state.account.referralCode || newReferral(name) });
    let next: AppState;
    if (data === 'fresh') next = emptyState(profile, country);
    else if (data === 'demo') {
      const s = seedState();
      next = { ...s, profile: { ...s.profile, ...profile }, tax: { ...s.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset } };
    } else next = {
      ...state, profile: { ...state.profile, ...profile },
      tax: state.tax.country === country ? state.tax : { ...state.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset },
    };
    replace({ ...next, account: account(), ui: { ...next.ui, locked: false } });
    setPhase('ready');
  };

  if (phase === 'ready') {
    const finished = done >= READY_STEPS.length;
    return (
      <div className="onboard">
        <div className={`onboard-card ready ${finished ? 'finished' : ''}`}>
          {finished && <div className="coin-rain" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.09}s`, animationDuration: `${1.4 + (i % 4) * 0.25}s` }} />)}</div>}
          <span key={finished ? 'yay' : 'wait'} className="ready-centi"><Mascot live mood={finished ? 'cheer' : 'think'} size={96} /></span>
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
      <div className="onboard-card has-hero">
        <div className="onb-hero">
          <Waves shape={step + 1} id="onb" />
          <span key={step} className="onb-centi"><Mascot live mood={STEP_MOOD[step]} size={70} /></span>
          <div key={`t${step}`} className="onb-say"><small>Step {step + 1} of {STEPS.length}</small><b>{STEP_SAY[step]}</b></div>
        </div>
        <div className="row-between">
          {step === 0
            ? <a href="#/" className="link onboard-back"><ArrowLeft size={16} /> Back to website</a>
            : <button type="button" className="link onboard-back" onClick={() => { setTried(false); setStep((s) => s - 1); }}><ArrowLeft size={16} /> Back</button>}
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={40} height={40} />
        </div>
        <Stepper step={step} />
        <div key={step} className={`onb-slide ${dir}`}>

        {step === 0 && (
          <form className="onboard-step" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!bizMissing.length) next(); }} noValidate>
            <h1>Tell us about your business</h1>
            <p className="muted">Hi {name.split(' ')[0]}! This sets up your books, taxes and protection. You can change it any time.</p>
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

        {step === 1 && (
          <div className="onboard-step">
            <h1>Verify it’s you</h1>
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

        {step === 2 && (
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
              {funding.length ? <span /> : <button type="button" className="link" onClick={next}>Skip for now</button>}
              <button type="button" className="btn lg" onClick={next} disabled={!funding.length}>Next</button>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="onboard-step">
            <h1>Review and finish</h1>
            <p className="muted">Check everything once. You can change any of it later in Profile.</p>
            <dl className="review-list">
              <div><dt>Account</dt><dd><b>{name}</b><small>{contact}</small></dd><span /></div>
              <div><dt>Business</dt><dd><b>{biz.businessName}</b><small>{[biz.industry, biz.legalType, biz.location].filter(Boolean).join(' · ')}</small></dd><button type="button" className="link" onClick={() => setStep(0)}>Edit</button></div>
              <div><dt>Verification</dt><dd>{kyc.status === 'verified' ? <><b><BadgeCheck size={15} /> Verified</b><small>{kyc.idType} ending {kyc.idLast4}</small></> : <><b>Not yet</b><small>Lenders need this before they can see your reports.</small></>}</dd><button type="button" className="link" onClick={() => setStep(1)}>Edit</button></div>
              <div><dt>Funding</dt><dd>{funding.length ? <><b>{funding.length} linked</b><small>{funding.map((f) => `${f.provider} •••• ${f.last4}`).join(' · ')}</small></> : <><b>None yet</b><small>You can link one later.</small></>}</dd><button type="button" className="link" onClick={() => setStep(2)}>Edit</button></div>
              <div><dt>Data</dt><dd><b>{data === 'demo' ? 'Sample data' : data === 'fresh' ? 'Start fresh' : 'Keep what I have'}</b><small>{data === 'demo' ? 'Six months of a demo store to explore.' : data === 'fresh' ? 'Empty books.' : 'Only the details above change.'}</small></dd><button type="button" className="link" onClick={() => setStep(0)}>Edit</button></div>
            </dl>
            <button type="button" className="btn lg block" onClick={finish}>Finish setup</button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
