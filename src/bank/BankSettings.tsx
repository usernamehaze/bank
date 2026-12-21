import { useEffect, useState, type FormEvent } from 'react';
import { requirePin } from '../components/PinPrompt';
import { BackupPanel } from '../components/Backup';
import { ReauthSetting } from '../components/PinPrompt';
import { ArrowLeftRight, BadgeCheck, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { hashPin, makeSalt, pinProblem, verifyPin } from '../lib/account';
import { LENDERS } from '../lib/share';
import { Field } from '../components/ui';
import { requireVerified } from '../components/VerifyCode';
import { isVerified, maskContact } from '../lib/verify';

const ROLES = ['Loan officer', 'Branch manager', 'Credit analyst', 'Collector', 'Cooperative treasurer'];

export default function BankSettings() {
  const { bank, setBank, reset } = useBank();
  const { flash } = useStore();
  const [inst, setInst] = useState(bank.institution);
  const [officer, setOfficer] = useState(bank.officer);
  const [role, setRole] = useState(bank.role);
  const [cur, setCur] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [err, setErr] = useState('');
  const insts = LENDERS.includes(inst) ? LENDERS : [inst, ...LENDERS];
  const verified = isVerified(bank);
  const [staffId, setStaffId] = useState('');
  const idClean = staffId.replace(/[^0-9a-z]/gi, '');
  const saveStaffId = async (e: FormEvent) => {
    e.preventDefault();
    if (idClean.length < 4) return;
    if (!(await requireVerified('To add your staff ID,', 'bank'))) return;
    setBank((s) => ({ ...s, staffIdLast4: idClean.slice(-4).toUpperCase(), verifiedAt: new Date().toISOString() }));
    setStaffId('');
    flash('Staff ID saved', `Ending ${idClean.slice(-4).toUpperCase()}`);
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!officer.trim()) return;
    if (officer.trim() !== bank.officer && !(await requireVerified('To change your name,', 'bank'))) return;
    setBank((s) => ({ ...s, institution: inst, officer: officer.trim(), role }));
    flash('Workspace saved');
  };
  const savePin = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (bank.pinHash && !(await verifyPin(cur, bank.pinSalt, bank.pinHash))) return setErr('Your current PIN is not right.');
    const p = pinProblem(p1);
    if (p) return setErr(p);
    if (p1 !== p2) return setErr('The two PINs do not match.');
    const salt = makeSalt();
    const hash = await hashPin(p1, salt);
    setBank((s) => ({ ...s, pinSalt: salt, pinHash: hash }));
    setCur(''); setP1(''); setP2('');
    flash(bank.pinHash ? 'Staff PIN changed' : 'Staff PIN set');
  };

  useEffect(() => { if (window.location.hash.includes('backup')) window.setTimeout(() => document.getElementById('backup')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200); }, []);
  return (
    <div className="grid">
      <form className="card" onSubmit={saveProfile}>
        <h3>Workspace</h3>
        <Field label="Institution"><select value={inst} onChange={(e) => setInst(e.target.value)}>{insts.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Your name"><input value={officer} onChange={(e) => setOfficer(e.target.value)} /></Field>
        <Field label="Role"><select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <button className="btn">Save</button>
      </form>
      <form className="card" onSubmit={saveStaffId}>
        <h3>Your details</h3>
        <p className="muted small">Work {/@/.test(bank.contact ?? '') ? 'email' : 'mobile'}: {!bank.contact ? 'none' : verified ? bank.contact : <>{maskContact(bank.contact)} <button type="button" className="link" onClick={async () => { await requireVerified('To show your full work email or mobile,', 'bank'); }}>Show</button></>}</p>
        <div className="row gap wrap">
          {bank.contact && (verified
            ? <span className="kyc-badge"><ShieldCheck size={15} /> {/@/.test(bank.contact) ? 'Email' : 'Mobile'} verified</span>
            : <button type="button" className="kyc-badge off" onClick={async () => { if (await requireVerified('To protect members\u2019 personal information,', 'bank')) flash('Verified', 'You can now open member details.'); }}><ShieldCheck size={15} /> Verify with a code</button>)}
          {bank.staffIdLast4 && <span className="kyc-badge"><BadgeCheck size={15} /> Staff ID •••• {bank.staffIdLast4}</span>}
        </div>
        {!bank.staffIdLast4 && <>
          <Field label="Staff / employee ID" hint="Only the last 4 characters are saved."><input value={staffId} onChange={(e) => setStaffId(e.target.value)} autoComplete="off" /></Field>
          <button className="btn" disabled={idClean.length < 4}>Save staff ID</button>
        </>}
      </form>
      <form className="card" onSubmit={savePin}>
        <h3>Staff PIN</h3>
        <p className="muted small">The PIN is stored only as a salted hash on this device. Lock the workspace when you step away from the counter.</p>
        {bank.pinHash && <Field label="Current PIN"><input type="password" inputMode="numeric" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>}
        <Field label="New PIN" hint="4 to 6 digits"><input type="password" inputMode="numeric" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>
        <Field label="Repeat new PIN"><input type="password" inputMode="numeric" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>
        {err && <p className="req small" role="alert">{err}</p>}
        <div className="row gap wrap">
          <button className="btn">{bank.pinHash ? 'Change PIN' : 'Set PIN'}</button>
          {bank.pinHash && <button type="button" className="btn ghost" onClick={() => { setBank((s) => ({ ...s, locked: true })); window.location.hash = '#/bank/login'; }}><Lock size={16} /> Lock now</button>}
        </div>
      </form>
      <section className="card span-2" id="backup">
        <h3>Backup & restore</h3>
        <BackupPanel kind="bank" />
      </section>
      <section className="card">
        <h3>Staff PIN</h3>
        <ReauthSetting />
      </section>
      <section className="card span-2">
        <h3>Demo data</h3>
        <p className="muted small">The portfolio is fictional: 22 Iloilo businesses with made-up names and numbers. Applications made in the business app on this device show up here too.</p>
        <div className="row gap wrap">
          <button className="btn ghost" onClick={async () => { if (confirm('Reset the demo portfolio? Your decisions and payments will be cleared.') && await requirePin('bank', bank.pinSalt, bank.pinHash, 'Enter your PIN to reset the portfolio')) { reset(); flash('Demo portfolio reset'); } }}><RotateCcw size={16} /> Reset demo portfolio</button>
          <a className="btn ghost" href="#/home"><ArrowLeftRight size={16} /> Open the business app</a>
        </div>
      </section>
    </div>
  );
}
