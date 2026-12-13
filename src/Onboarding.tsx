import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Database, Loader2, Sparkles } from 'lucide-react';
import { useStore } from './lib/store';
import { emptyState, seedState } from './lib/seed';
import { JURISDICTIONS } from './lib/jurisdictions';

const INDUSTRIES = ['Retail & food', 'Sari-sari store', 'Food & drinks / carinderia', 'Online selling', 'Services (salon, repair, laundry)', 'Agriculture & fishing', 'Transport & delivery', 'Construction & trades', 'Professional services', 'Manufacturing', 'Other'];
const LEGAL = ['Sole proprietor', 'Partnership', 'Corporation', 'Cooperative', 'Freelancer / self-employed', 'Not registered yet'];
const ROLES = ['Owner', 'Bookkeeper or accountant', 'Manager', 'Family member helping out'];
const EMPLOYEES = ['Just the owner', '2–5', '6–10', '11–50', 'More than 50'];
const READY_STEPS = ['Setting up your chart of accounts', 'Preparing your tax calendar', 'Turning on scam & phishing protection', 'Connecting sales, bills and invoices', 'Personalising your home page'];

type Form = { businessName: string; owner: string; industry: string; legalType: string; role: string; employees: string; country: string; location: string };

export default function Onboarding() {
  const { state, replace, update } = useStore();
  const [form, setForm] = useState<Form>({
    businessName: state.profile.businessName, owner: state.profile.owner, industry: state.profile.industry ?? '', legalType: state.profile.legalType ?? '',
    role: state.profile.role ?? '', employees: state.profile.employees ?? '', country: state.tax.country ?? 'PH', location: state.profile.location,
  });
  const [data, setData] = useState<'keep' | 'demo' | 'fresh'>('keep');
  const [tried, setTried] = useState(false);
  const [phase, setPhase] = useState<'form' | 'ready'>('form');
  const [done, setDone] = useState(0);
  const required: (keyof Form)[] = ['businessName', 'owner', 'industry', 'legalType', 'role', 'country'];
  const missing = required.filter((k) => !form[k].trim());
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (phase !== 'ready' || done >= READY_STEPS.length) return;
    const t = window.setTimeout(() => setDone((d) => d + 1), 650);
    return () => clearTimeout(t);
  }, [phase, done]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (missing.length) return;
    const profile = { businessName: form.businessName.trim(), owner: form.owner.trim(), industry: form.industry, legalType: form.legalType, role: form.role, employees: form.employees, location: form.location.trim(), businessType: form.industry };
    const country = form.country;
    const nj = JURISDICTIONS.find((j) => j.code === country);
    if (data === 'fresh') replace(emptyState(profile, country));
    else if (data === 'demo') {
      const s = seedState();
      replace({ ...s, profile: { ...s.profile, ...profile }, tax: { ...s.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset } });
    } else update((s) => ({
      ...s, profile: { ...s.profile, ...profile },
      tax: s.tax.country === country ? s.tax : { ...s.tax, country, currency: undefined, intl: country === 'PH' ? undefined : nj?.preset },
    }));
    setPhase('ready');
  };

  const err = (k: keyof Form) => tried && !form[k].trim();

  if (phase === 'ready') {
    const finished = done >= READY_STEPS.length;
    return (
      <div className="onboard">
        <div className="onboard-card ready">
          <img className="ready-logo" src={`brand/centimo/split-coin-intro-${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}.svg`} alt="Centimo" />
          <h1>{finished ? `You're all set, ${form.owner.split(' ')[0]}!` : 'Getting everything ready'}</h1>
          <p className="muted">{finished ? `${form.businessName} is ready to go.` : 'This only takes a moment.'}</p>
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
      <form className="onboard-card" onSubmit={submit} noValidate>
        <a href="#/dashboard" className="link onboard-back"><ArrowLeft size={16} /> Back to the app</a>
        <img src="icons/icon.svg" alt="" width={48} height={48} />
        <h1>Here's what we have so far</h1>
        <p className="muted">Tell us about your business so we can set up your books, taxes and protection. You can change this any time.</p>

        <div className="onboard-grid">
          <label className={`field ${err('businessName') ? 'invalid' : ''}`}><span>Business name *</span><input value={form.businessName} onChange={set('businessName')} />{err('businessName') && <small className="req">Required</small>}</label>
          <label className={`field ${err('owner') ? 'invalid' : ''}`}><span>Your name *</span><input value={form.owner} onChange={set('owner')} />{err('owner') && <small className="req">Required</small>}</label>
          <label className={`field ${err('industry') ? 'invalid' : ''}`}><span>Industry *</span>
            <select value={form.industry} onChange={set('industry')}><option value="">Select…</option>{INDUSTRIES.map((x) => <option key={x}>{x}</option>)}</select>{err('industry') && <small className="req">Required</small>}</label>
          <label className={`field ${err('legalType') ? 'invalid' : ''}`}><span>Business type *</span>
            <select value={form.legalType} onChange={set('legalType')}><option value="">Select…</option>{LEGAL.map((x) => <option key={x}>{x}</option>)}</select>{err('legalType') && <small className="req">Required</small>}</label>
          <label className={`field ${err('role') ? 'invalid' : ''}`}><span>Your role *</span>
            <select value={form.role} onChange={set('role')}><option value="">Select…</option>{ROLES.map((x) => <option key={x}>{x}</option>)}</select>{err('role') && <small className="req">Required</small>}</label>
          <label className="field"><span>Employees</span>
            <select value={form.employees} onChange={set('employees')}><option value="">Select…</option>{EMPLOYEES.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className={`field ${err('country') ? 'invalid' : ''}`}><span>Country (for taxes) *</span>
            <select value={form.country} onChange={set('country')}>{JURISDICTIONS.map((j) => <option key={j.code} value={j.code}>{j.name}</option>)}</select></label>
          <label className="field"><span>City / town</span><input value={form.location} onChange={set('location')} placeholder="e.g. Jaro, Iloilo City" /></label>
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

        {tried && missing.length > 0 && <p className="req">Fill in the required fields marked * to continue.</p>}
        <button className="btn lg block">Next</button>
      </form>
    </div>
  );
}
