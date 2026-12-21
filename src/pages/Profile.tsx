import { useEffect, useState } from 'react';
import { BackupPanel } from '../components/Backup';
import { ReauthSetting } from '../components/PinPrompt';
import { HardDriveDownload } from 'lucide-react';
import { BadgeCheck, Bell, Copy, Gift, KeyRound, Lock, LogOut, Moon, Pencil, RotateCcw, Share2, ShieldCheck, Star, Sun, Trash2, UserRound, Wallet } from 'lucide-react';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/device';
import { hashPin, initials, makeSalt, pinProblem, verifyPin } from '../lib/account';
import { uid } from '../lib/format';
import { FUNDING_KINDS, ID_TYPES } from '../Onboarding';
import type { Account, FundingSource } from '../lib/types';
import { Card, Field } from '../components/ui';
import { requireVerified } from '../components/VerifyCode';
import { isVerified, maskContact } from '../lib/verify';

const NOTIFY: { key: keyof Account['notify']; label: string; sub: string }[] = [
  { key: 'scams', label: 'Scam & security alerts', sub: 'Phishing links, fake texts, unusual logins' },
  { key: 'bills', label: 'Bills due', sub: 'Supplier bills a few days before they are due' },
  { key: 'tax', label: 'Tax deadlines', sub: 'Returns to file and pay' },
  { key: 'budgets', label: 'Budget alerts', sub: 'When a budget reaches 80% and 100%' },
  { key: 'stock', label: 'Low stock', sub: 'Products running out' },
];

export default function Profile() {
  const { state, update, flash, reset } = useStore();
  const [theme, toggleTheme] = useTheme();
  const a = state.account;
  const setAccount = (fn: (a: Account) => Account) => update((s) => ({ ...s, account: fn(s.account) }));

  // Edit profile
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(a.name || state.profile.owner);
  const [contact, setContact] = useState(a.contact);
  // PIN
  const [pinOpen, setPinOpen] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newPin2, setNewPin2] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  // Funding
  const [addOpen, setAddOpen] = useState(false);
  const [kind, setKind] = useState<FundingSource['kind']>('bank');
  const [provider, setProvider] = useState('');
  const [last4, setLast4] = useState('');
  // KYC
  const [kycOpen, setKycOpen] = useState(false);
  const [idType, setIdType] = useState(ID_TYPES[0]);
  const [idNumber, setIdNumber] = useState('');

  const saveProfile = () => {
    if (!name.trim() || !contact.trim()) return;
    setAccount((x) => ({ ...x, name: name.trim(), contact: contact.trim() }));
    update((s) => ({ ...s, profile: { ...s.profile, owner: name.trim() } }));
    setEditing(false);
    flash('Profile saved');
  };

  const savePin = async () => {
    if (a.pinHash && !(await verifyPin(oldPin, a.pinSalt, a.pinHash))) { setPinMsg('Your current PIN is not right.'); return; }
    const p = pinProblem(newPin);
    if (p) { setPinMsg(p); return; }
    if (newPin !== newPin2) { setPinMsg("The new PINs don't match."); return; }
    const salt = makeSalt();
    const hash = await hashPin(newPin, salt);
    setAccount((x) => ({ ...x, pinSalt: salt, pinHash: hash }));
    setPinOpen(false); setOldPin(''); setNewPin(''); setNewPin2(''); setPinMsg('');
    flash(a.pinHash ? 'PIN changed' : 'PIN set', 'The app now asks for it when you open it or log out.');
  };

  const addFunding = () => {
    if (!provider.trim() || !/^\d{4}$/.test(last4)) return;
    setAccount((x) => ({ ...x, funding: [...x.funding, { id: uid(), kind, provider: provider.trim(), last4, primary: x.funding.length === 0 }] }));
    flash('Linked', `${provider.trim()} •••• ${last4}`);
    setProvider(''); setLast4(''); setAddOpen(false);
  };
  const removeFunding = (id: string) => setAccount((x) => {
    const gone = x.funding.find((f) => f.id === id);
    const rest = x.funding.filter((f) => f.id !== id);
    return { ...x, funding: rest.map((f, i) => ({ ...f, primary: gone?.primary ? i === 0 : f.primary })) };
  });
  const makePrimary = (id: string) => setAccount((x) => ({ ...x, funding: x.funding.map((f) => ({ ...f, primary: f.id === id })) }));

  const verified = isVerified(a);
  /** Personal details: check the code first (once every 30 days), then go ahead. */
  const guard = (why: string, go: () => void) => async () => { if (await requireVerified(why)) go(); };

  const verifyId = () => {
    const d = idNumber.replace(/[^0-9a-z]/gi, '');
    if (d.length < 6) return;
    setAccount((x) => ({ ...x, kyc: { status: 'verified', idType, idLast4: d.slice(-4).toUpperCase(), verifiedAt: new Date().toISOString() } }));
    setIdNumber(''); setKycOpen(false);
    flash('Identity verified', `${idType} ending ${d.slice(-4).toUpperCase()}`);
  };

  const invite = `Try Centimo for your business books, taxes and scam protection. Use my code ${a.referralCode}.`;
  const share = async () => {
    const url = `${location.origin}${location.pathname}#/`;
    if (navigator.share) { try { await navigator.share({ title: 'Centimo', text: invite, url }); } catch { /* cancelled */ } }
    else { await navigator.clipboard?.writeText(`${invite} ${url}`); flash('Invite copied', 'Paste it in a chat with a friend.'); }
  };

  const logOut = () => {
    if (!a.pinHash) { setPinOpen(true); flash('Set a PIN first', 'Logging out locks the app with your PIN, so set one to protect your data.', 'warning'); return; }
    update((s) => ({ ...s, ui: { ...s.ui, locked: true } }));
  };
  const askDevice = async () => {
    if (!('Notification' in window)) { flash('Not supported', 'This browser cannot show notifications.', 'warning'); return; }
    const r = await Notification.requestPermission();
    flash(r === 'granted' ? 'Phone alerts on' : 'Phone alerts off', r === 'granted' ? 'You will get alerts even when Centimo is in the background.' : 'You can turn them on later in your browser settings.');
  };

  useEffect(() => { if (window.location.hash.includes('verify') && !isVerified(state.account)) void requireVerified('To protect your personal information,').then((ok) => ok && flash('Verified', 'You can now see and change your personal details.')); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (window.location.hash.includes('backup')) window.setTimeout(() => document.getElementById('backup')?.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200); }, []);
  return (
    <div className="grid profile">
      <Card className="span-2 profile-hero">
        <div className="avatar lg" aria-hidden="true">{initials(a.name || state.profile.owner)}</div>
        {editing ? (
          <div className="profile-edit">
            <Field label="Your name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Mobile number or email"><input value={contact} onChange={(e) => setContact(e.target.value)} /></Field>
            <div className="row gap"><button className="btn" onClick={saveProfile} disabled={!name.trim() || !contact.trim()}>Save</button><button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button></div>
          </div>
        ) : (
          <div className="profile-who">
            <h2>{a.name || state.profile.owner}</h2>
            <p className="muted">{state.profile.role ?? 'Owner'} · {state.profile.businessName}</p>
            <p className="muted small">{!a.contact ? 'No contact added' : verified ? a.contact : <>{maskContact(a.contact)} <button className="link" onClick={guard('To show your full mobile number or email,', () => {})}>Show</button></>}</p>
            <div className="row gap wrap">
              {a.kyc.status === 'verified'
                ? <span className="kyc-badge"><BadgeCheck size={15} /> Verified · {a.kyc.idType} •••• {a.kyc.idLast4}</span>
                : <button className="kyc-badge off" onClick={guard('To add your ID,', () => setKycOpen(true))}><ShieldCheck size={15} /> Not verified, verify now</button>}
              <span className="kyc-badge plain"><Lock size={15} /> {a.pinHash ? 'PIN on' : 'No PIN'}</span>
              {a.contact && (verified
                ? <span className="kyc-badge"><ShieldCheck size={15} /> {/@/.test(a.contact) ? 'Email' : 'Mobile'} verified</span>
                : <button className="kyc-badge off" onClick={guard('To protect your personal information,', () => flash('Verified', 'You can now see and change your personal details.'))}><ShieldCheck size={15} /> Verify {/@/.test(a.contact) ? 'email' : 'mobile'} with a code</button>)}
            </div>
          </div>
        )}
        {!editing && <button className="btn ghost" onClick={guard('To change your name, mobile number or email,', () => setEditing(true))}><Pencil size={15} /> Edit profile</button>}
      </Card>

      <Card title={<><Wallet size={18} /> Linked accounts</>} action={<button className="btn sm" onClick={addOpen ? () => setAddOpen(false) : guard('To link a bank, card or wallet,', () => setAddOpen(true))}>{addOpen ? 'Cancel' : '+ Link'}</button>}>
        {a.funding.length === 0 && !addOpen && <p className="muted">No bank, card or wallet linked yet.</p>}
        <ul className="funding-list">
          {a.funding.map((f) => {
            const K = FUNDING_KINDS.find((k) => k.id === f.kind)!;
            return (
              <li key={f.id}>
                <span className="fs-icon"><K.icon size={18} /></span>
                <span><b>{f.provider}</b><small className="muted">{K.label} •••• {f.last4}</small></span>
                {f.primary ? <em className="chip on">Primary</em> : <button className="link" onClick={() => makePrimary(f.id)}><Star size={13} /> Make primary</button>}
                <button className="icon-btn sm" onClick={() => removeFunding(f.id)} aria-label={`Unlink ${f.provider}`}><Trash2 size={14} /></button>
              </li>
            );
          })}
        </ul>
        {addOpen && (
          <div className="stack">
            <div className="seg">{FUNDING_KINDS.map((k) => <button key={k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>{k.label}</button>)}</div>
            <Field label={kind === 'bank' ? 'Bank name' : kind === 'card' ? 'Issuing bank' : 'Wallet name'}><input value={provider} onChange={(e) => setProvider(e.target.value)} /></Field>
            <Field label={FUNDING_KINDS.find((k) => k.id === kind)!.field} hint="Never enter a full number, PIN or OTP."><input inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))} /></Field>
            <button className="btn" onClick={addFunding} disabled={!provider.trim() || last4.length !== 4}>Link account</button>
          </div>
        )}
      </Card>

      <Card title={<><KeyRound size={18} /> Security & PIN</>}>
        <div className="sheet-list">
          <button onClick={() => setPinOpen((o) => !o)}><KeyRound size={18} /> {a.pinHash ? 'Change PIN' : 'Set a PIN'}</button>
          {a.pinHash && <button onClick={() => update((s) => ({ ...s, ui: { ...s.ui, locked: true } }))}><Lock size={18} /> Lock now</button>}
          {a.kyc.status !== 'verified' && <button onClick={kycOpen ? () => setKycOpen(false) : guard('To add your ID,', () => setKycOpen(true))}><BadgeCheck size={18} /> Verify identity</button>}
          <a href="#/security"><ShieldCheck size={18} /> Security Center</a>
        </div>
        {a.pinHash && <ReauthSetting />}
        {pinOpen && (
          <div className="stack">
            {a.pinHash && <Field label="Current PIN"><input type="password" inputMode="numeric" maxLength={6} value={oldPin} onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))} /></Field>}
            <Field label="New PIN (4–6 digits)"><input type="password" inputMode="numeric" maxLength={6} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} /></Field>
            <Field label="Confirm new PIN"><input type="password" inputMode="numeric" maxLength={6} value={newPin2} onChange={(e) => setNewPin2(e.target.value.replace(/\D/g, ''))} /></Field>
            {pinMsg && <p className="req" role="alert">{pinMsg}</p>}
            <button className="btn" onClick={savePin}>Save PIN</button>
          </div>
        )}
        {kycOpen && (
          <div className="stack">
            <Field label="ID type"><select value={idType} onChange={(e) => setIdType(e.target.value)}>{ID_TYPES.map((x) => <option key={x}>{x}</option>)}</select></Field>
            <Field label="ID number" hint="Only the last 4 characters are saved."><input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} autoComplete="off" /></Field>
            <button className="btn" onClick={verifyId} disabled={idNumber.replace(/[^0-9a-z]/gi, '').length < 6}>Verify (demo)</button>
          </div>
        )}
      </Card>

      <Card title={<><HardDriveDownload size={18} /> Backup & restore</>} className="span-2" >
        <div id="backup" />
        <BackupPanel kind="business" />
      </Card>

      <Card title={<><Bell size={18} /> Notifications</>}>
        <ul className="toggles">
          {NOTIFY.map((n) => (
            <li key={n.key}>
              <span><b>{n.label}</b><small className="muted">{n.sub}</small></span>
              <label className="switch"><input type="checkbox" checked={a.notify[n.key]} onChange={(e) => setAccount((x) => ({ ...x, notify: { ...x.notify, [n.key]: e.target.checked } }))} aria-label={n.label} /><span /></label>
            </li>
          ))}
        </ul>
        <button className="btn ghost" onClick={askDevice}><Bell size={15} /> Allow alerts on this phone</button>
      </Card>

      <Card title={<><Gift size={18} /> Invite friends</>}>
        <p className="muted">Know another negosyante? Share Centimo with them.</p>
        <div className="referral"><code>{a.referralCode}</code>
          <button className="icon-btn" onClick={async () => { await navigator.clipboard?.writeText(a.referralCode); flash('Code copied'); }} aria-label="Copy code"><Copy size={16} /></button></div>
        <button className="btn" onClick={share}><Share2 size={16} /> Share invite</button>
      </Card>

      <Card title={<><UserRound size={18} /> Settings</>} className="span-2">
        <div className="sheet-list">
          <a href="#/setup"><Pencil size={18} /> Business setup</a>
          <button onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button onClick={() => { if (confirm('Reset all data back to the demo store?')) reset(); }}><RotateCcw size={18} /> Reset demo data</button>
          <button className="danger" onClick={logOut}><LogOut size={18} /> Log out</button>
        </div>
        <p className="muted small app-version">Centimo version {__BUILD__}. It updates itself when you open it.</p>
      </Card>
    </div>
  );
}
