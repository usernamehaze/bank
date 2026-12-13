import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Building2, Eye, EyeOff, FileSearch, Fingerprint, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { hashPin, makeSalt, pinProblem, verifyPin } from '../lib/account';
import { portfolio } from '../lib/bank';
import { LENDERS } from '../lib/share';
import { CountUp } from '../components/ui';
import { php, today } from '../lib/format';

const ROLES = ['Loan officer', 'Branch manager', 'Credit analyst', 'Collector', 'Cooperative treasurer'];

/** Sign in to the lender workspace, or set it up the first time. */
export default function BankAuth() {
  const { bank, setBank, loans, borrowers } = useBank();
  const hasPin = !!bank.pinHash && bank.setup;
  const pf = portfolio({ loans, borrowers }, today());

  const [pin, setPin] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(false);
  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    if (await verifyPin(pin, bank.pinSalt, bank.pinHash)) { setBank((s) => ({ ...s, locked: false })); window.location.hash = '#/bank/portfolio'; return; }
    setErr('That staff PIN is not right.'); setPin(''); setShake(true); window.setTimeout(() => setShake(false), 450);
  };

  const [inst, setInst] = useState(LENDERS[0]);
  const [name, setName] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [tried, setTried] = useState(false);
  const p1Err = pinProblem(p1);
  const setup = async (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (!name.trim() || p1Err || p1 !== p2) return;
    const salt = makeSalt();
    const hash = await hashPin(p1, salt);
    setBank((s) => ({ ...s, institution: inst, officer: name.trim(), role, pinSalt: salt, pinHash: hash, setup: true, locked: false }));
    window.location.hash = '#/bank/portfolio';
  };
  const demo = () => { setBank((s) => ({ ...s, officer: s.officer || 'Demo Officer', setup: true, locked: false })); window.location.hash = '#/bank/portfolio'; };

  return (
    <div className="auth bank-auth">
      <aside className="auth-brand">
        <a href="#/" className="auth-back"><ArrowLeft size={16} /> Back to website</a>
        <img className="auth-logo" src="brand/centimo/split-coin-intro-dark.svg" alt="Centimo" />
        <span className="eyebrow bank-eyebrow"><Building2 size={14} /> For banks, cooperatives & lenders</span>
        <h2>Lend to the businesses<br /><span>others can’t see.</span></h2>
        <p>Applications backed by real daily records, explainable scores, early warnings and member scam protection, in one workspace.</p>
        <div className="auth-card bank-card" aria-hidden="true">
          <div className="row-between"><small>Loans outstanding</small><em>PAR 30 · {(pf.par30 * 100).toFixed(1)}%</em></div>
          <b><CountUp value={pf.outstanding} format={php} duration={1400} /></b>
          <div className="bank-risk-mini">{pf.risk.map((r) => <i key={r.band} className={r.band} style={{ flex: Math.max(0.05, r.amount) }} />)}</div>
          <small className="bank-risk-legend"><span>Low</span><span>Medium</span><span>High risk</span></small>
        </div>
        <div className="auth-alert" aria-hidden="true"><FileSearch size={18} /><span><b>{pf.pipeline.submitted + pf.pipeline.review} applications to review</b><small>Ranked by score and affordability</small></span></div>
        <ul className="auth-points">
          <li><TrendingUp size={15} /> Explainable credit scores</li>
          <li><ShieldCheck size={15} /> Consent-based data sharing</li>
          <li><Fingerprint size={15} /> Staff PIN lock</li>
        </ul>
      </aside>

      <main className="auth-main">
        <div className="auth-form">
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={44} height={44} className="auth-mark" />
          {hasPin ? (
            <form onSubmit={signIn} noValidate className="auth-pane">
              <span className="eyebrow bank-eyebrow"><Building2 size={14} /> {bank.institution}</span>
              <h1>Welcome back, {bank.officer.split(' ')[0]}</h1>
              <p className="muted">{bank.role} · Sign in to the lender workspace</p>
              <label className={`field ${err ? 'invalid' : ''}`}><span>Staff PIN</span>
                <div className={`pin-input ${shake ? 'shake' : ''}`}>
                  <input type={show ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" maxLength={6} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} autoFocus placeholder="••••" />
                  <button type="button" className="icon-btn sm" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide PIN' : 'Show PIN'}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                </div>
                {err && <small className="req" role="alert">{err}</small>}
              </label>
              <button className="btn lg block"><Fingerprint size={18} /> Sign in</button>
              <p className="fine"><ShieldCheck size={15} /> Each staff member should use their own PIN. Lock the workspace when you step away.</p>
            </form>
          ) : (
            <form onSubmit={setup} noValidate className="auth-pane">
              <h1>Set up your lender workspace</h1>
              <p className="muted">For loan officers at banks, cooperatives and microfinance lenders. Takes a minute.</p>
              <label className="field"><span>Institution</span>
                <select value={inst} onChange={(e) => setInst(e.target.value)}>{LENDERS.map((l) => <option key={l}>{l}</option>)}</select>
                <small>Demo institutions only. A live version would verify your institution first.</small>
              </label>
              <div className="auth-two">
                <label className={`field ${tried && !name.trim() ? 'invalid' : ''}`}><span>Your name</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />{tried && !name.trim() && <small className="req">Required</small>}</label>
                <label className="field"><span>Role</span><select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
              </div>
              <div className="auth-two">
                <label className={`field ${tried && p1Err ? 'invalid' : ''}`}><span>Staff PIN (4–6 digits)</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={p1} onChange={(e) => setP1(e.target.value.replace(/\D/g, ''))} />{tried && p1Err && <small className="req">{p1Err}</small>}</label>
                <label className={`field ${tried && p1 !== p2 ? 'invalid' : ''}`}><span>Confirm PIN</span><input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={p2} onChange={(e) => setP2(e.target.value.replace(/\D/g, ''))} />{tried && p1 !== p2 && <small className="req">PINs don't match</small>}</label>
              </div>
              <button className="btn lg block">Open workspace <ArrowRight size={18} /></button>
              <button type="button" className="btn lg block ghost" onClick={demo}><Sparkles size={18} /> Explore the demo workspace</button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
