import { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Check, Database, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { LENDERS } from '../lib/share';
import { seedBank } from '../lib/bank';
import { today } from '../lib/format';
import { Stepper } from '../Onboarding';

const STEPS = ['Institution', 'Verification', 'Lending setup', 'Review'];
const INST_TYPES = ['Rural bank', 'Cooperative', 'Microfinance lender', 'Thrift / savings bank', 'Lending company'];
const ROLES = ['Loan officer', 'Branch manager', 'Credit analyst', 'Collector', 'Cooperative treasurer'];
const PRODUCTS = ['Micro-business loan', 'Sari-sari restocking', 'Agri & fishing loan', 'Salary loan', 'Equipment loan', 'Emergency loan'];
const LANGS = [['hil', 'Hiligaynon'], ['tl', 'Tagalog'], ['en', 'English']] as const;
const READY = ['Securing the workspace with your staff PIN', 'Loading your loan book', 'Ranking the application queue', 'Turning on early warnings', 'Preparing member scam protection'];

/** #/bank/setup: four short steps after a staff member registers. */
export default function BankOnboarding() {
  const { bank, setBank } = useBank();
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const first = (bank.officer || 'there').split(' ')[0];

  // 1. Institution
  const [inst, setInst] = useState(LENDERS.includes(bank.institution) ? bank.institution : LENDERS[0]);
  const [instType, setInstType] = useState(bank.instType ?? INST_TYPES[0]);
  const [branch, setBranch] = useState(bank.branch ?? '');
  const [role, setRole] = useState(bank.role || ROLES[0]);
  // 2. Verification (only the last 4 characters of the staff ID are kept)
  const [staffId, setStaffId] = useState('');
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<{ last4: string; at: string } | null>(bank.staffIdLast4 && bank.verifiedAt ? { last4: bank.staffIdLast4, at: bank.verifiedAt } : null);
  // 3. Lending setup
  const [products, setProducts] = useState<string[]>(bank.products ?? PRODUCTS.slice(0, 3));
  const [lang, setLang] = useState<'hil' | 'tl' | 'en'>(bank.reminderLang ?? 'hil');
  const [book, setBook] = useState<'demo' | 'empty'>('demo');

  const [phase, setPhase] = useState<'steps' | 'ready'>('steps');
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (phase !== 'ready' || done >= READY.length) return;
    const t = window.setTimeout(() => setDone((d) => d + 1), 550);
    return () => clearTimeout(t);
  }, [phase, done]);

  const next = () => { setTried(false); setStep((s) => s + 1); window.scrollTo(0, 0); };
  const idClean = staffId.replace(/[^0-9a-z]/gi, '');
  const verify = () => {
    setTried(true);
    if (idClean.length < 4 || code.trim().length < 4) return;
    setVerifying(true);
    window.setTimeout(() => { setVerifying(false); setVerified({ last4: idClean.slice(-4).toUpperCase(), at: new Date().toISOString() }); setStaffId(''); setCode(''); }, 1300);
  };
  const toggle = (p: string) => setProducts((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]));

  const finish = () => {
    setBank((s) => {
      const base = book === 'demo' ? seedBank(today(), inst) : { ...seedBank(today(), inst), borrowers: [], loans: [], advisories: [] };
      return {
        ...base, institution: inst, officer: s.officer, contact: s.contact, pinHash: s.pinHash, pinSalt: s.pinSalt, role, instType, branch: branch.trim(),
        staffIdLast4: verified?.last4, verifiedAt: verified?.at, products, reminderLang: lang, setup: true, locked: false,
      };
    });
    setPhase('ready');
  };

  if (phase === 'ready') {
    const fin = done >= READY.length;
    return (
      <div className="onboard">
        <div className="onboard-card ready">
          <img className="ready-logo" src={`brand/centimo/split-coin-intro-${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}.svg`} alt="Centimo" />
          <h1>{fin ? `You're all set, ${first}!` : 'Getting your workspace ready'}</h1>
          <p className="muted">{fin ? `${inst} is ready.` : 'This only takes a moment.'}</p>
          <ul className="ready-list">
            {READY.map((s, i) => <li key={s} className={i < done ? 'done' : i === done ? 'now' : ''}><span>{i < done ? <Check size={16} /> : i === done ? <Loader2 size={16} className="spin" /> : null}</span>{s}</li>)}
          </ul>
          <a className={`btn lg block ${fin ? '' : 'disabled'}`} href="#/bank/portfolio" aria-disabled={!fin} onClick={(e) => !fin && e.preventDefault()}>Open workspace</a>
        </div>
      </div>
    );
  }

  return (
    <div className="onboard">
      <div className="onboard-card">
        <div className="row-between">
          {step === 0
            ? <button type="button" className="link onboard-back" onClick={() => { setBank((s) => ({ ...s, locked: true })); window.location.hash = '#/bank/login'; }}><ArrowLeft size={16} /> Sign out</button>
            : <button type="button" className="link onboard-back" onClick={() => { setTried(false); setStep((s) => s - 1); }}><ArrowLeft size={16} /> Back</button>}
          <span className="bank-badge"><ShieldCheck size={14} /> Lender workspace</span>
        </div>
        <Stepper step={step} steps={STEPS} />

        {step === 0 && (
          <form className="onboard-step" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (branch.trim()) next(); }}>
            <h1>Your institution</h1>
            <p className="muted">Hi {first}! Tell us where you work so the workspace shows the right name on reminders and reports.</p>
            <div className="onboard-grid">
              <label className="field span-2"><span>Institution *</span><select value={inst} onChange={(e) => setInst(e.target.value)}>{LENDERS.map((x) => <option key={x}>{x}</option>)}</select><small>Demo institutions only. A live version would confirm your institution first.</small></label>
              <label className="field"><span>Type</span><select value={instType} onChange={(e) => setInstType(e.target.value)}>{INST_TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className="field"><span>Your role</span><select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((x) => <option key={x}>{x}</option>)}</select></label>
              <label className={`field span-2 ${tried && !branch.trim() ? 'invalid' : ''}`}><span>Branch *</span><input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="e.g. Jaro, Iloilo City" />{tried && !branch.trim() && <small className="req">Required</small>}</label>
            </div>
            <button className="btn lg block">Next</button>
          </form>
        )}

        {step === 1 && (
          <div className="onboard-step">
            <h1>Verify you’re staff</h1>
            <p className="muted">Borrowers’ records are sensitive, so we check you work at {inst.replace(' (demo)', '')}. We keep only the last 4 characters of your staff ID.</p>
            {verified ? (
              <div className="kyc-done"><BadgeCheck size={30} /><div><b>Staff verified</b><small className="muted">Staff ID ending {verified.last4}</small></div>
                <button type="button" className="link" onClick={() => setVerified(null)}>Use a different ID</button></div>
            ) : (
              <div className="onboard-grid">
                <label className={`field ${tried && idClean.length < 4 ? 'invalid' : ''}`}><span>Staff / employee ID *</span><input value={staffId} onChange={(e) => setStaffId(e.target.value)} autoComplete="off" /><small>{tried && idClean.length < 4 ? <span className="req">Enter your staff ID</span> : 'Only the last 4 characters are saved.'}</small></label>
                <label className={`field ${tried && code.trim().length < 4 ? 'invalid' : ''}`}><span>Branch access code *</span><input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" /><small>{tried && code.trim().length < 4 ? <span className="req">Ask your branch manager</span> : 'From your branch manager. Not saved.'}</small></label>
                <div className="field kyc-verify span-2"><button type="button" className="btn" onClick={verify} disabled={verifying}>{verifying ? <><Loader2 size={16} className="spin" /> Checking…</> : <><BadgeCheck size={16} /> Verify</>}</button></div>
              </div>
            )}
            <p className="fine"><ShieldCheck size={15} /> Demo: nothing is sent anywhere. A live version would check with your institution’s staff directory.</p>
            <div className="row-between onboard-actions">
              <button type="button" className="link" onClick={next}>Skip for now</button>
              <button type="button" className="btn lg" onClick={next} disabled={!verified}>Next</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="onboard-step">
            <h1>Lending setup</h1>
            <p className="muted">What you lend and how you talk to members. This shapes the review queue and reminders.</p>
            <div className="field"><span>Loan products you offer</span>
              <div className="chips wrap">{PRODUCTS.map((p) => <button key={p} type="button" className={`chip ${products.includes(p) ? 'on' : ''}`} onClick={() => toggle(p)} aria-pressed={products.includes(p)}>{products.includes(p) && <Check size={13} />} {p}</button>)}</div>
            </div>
            <div className="field"><span>Language for payment reminders</span>
              <div className="seg">{LANGS.map(([id, l]) => <button key={id} type="button" className={lang === id ? 'on' : ''} onClick={() => setLang(id)}>{l}</button>)}</div>
            </div>
            <fieldset className="onboard-data">
              <legend>Your loan book</legend>
              {([['demo', Sparkles, 'Load the demo portfolio', '22 fictional Iloilo businesses with loans, payments and warnings.'], ['empty', Database, 'Start empty', 'Applications arrive as businesses share their Centimo reports.']] as const).map(([id, Icon, t, sub]) => (
                <label key={id} className={`option-card ${book === id ? 'on' : ''}`}>
                  <input type="radio" name="book" checked={book === id} onChange={() => setBook(id)} />
                  <Icon size={18} /><span><b>{t}</b><small>{sub}</small></span>
                </label>
              ))}
            </fieldset>
            {tried && !products.length && <p className="req">Pick at least one product.</p>}
            <button type="button" className="btn lg block" onClick={() => { setTried(true); if (products.length) next(); }}>Next</button>
          </div>
        )}

        {step === 3 && (
          <div className="onboard-step">
            <h1>Review and finish</h1>
            <p className="muted">Check everything once. You can change it later in Settings.</p>
            <dl className="review-list">
              <div><dt>Staff</dt><dd><b>{bank.officer}</b><small>{role} · {bank.contact}</small></dd><span /></div>
              <div><dt>Institution</dt><dd><b>{inst}</b><small>{instType} · {branch}</small></dd><button type="button" className="link" onClick={() => setStep(0)}>Edit</button></div>
              <div><dt>Verification</dt><dd>{verified ? <><b><BadgeCheck size={15} /> Verified</b><small>Staff ID ending {verified.last4}</small></> : <><b>Not yet</b><small>You can verify later in Settings.</small></>}</dd><button type="button" className="link" onClick={() => setStep(1)}>Edit</button></div>
              <div><dt>Lending</dt><dd><b>{products.length} product{products.length === 1 ? '' : 's'}</b><small>{products.join(' · ')} · reminders in {LANGS.find(([id]) => id === lang)![1]}</small></dd><button type="button" className="link" onClick={() => setStep(2)}>Edit</button></div>
              <div><dt>Loan book</dt><dd><b>{book === 'demo' ? 'Demo portfolio' : 'Empty'}</b><small>{book === 'demo' ? 'Fictional data to explore every screen.' : 'Ready for your first application.'}</small></dd><button type="button" className="link" onClick={() => setStep(2)}>Edit</button></div>
            </dl>
            <button type="button" className="btn lg block" onClick={finish}>Finish setup</button>
          </div>
        )}
      </div>
    </div>
  );
}
