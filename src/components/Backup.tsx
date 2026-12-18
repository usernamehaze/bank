import { useRef, useState } from 'react';
import { CloudUpload, Download, HardDriveDownload, History, ShieldCheck } from 'lucide-react';
import { useStore } from '../lib/store';
import { useBank } from '../lib/bankStore';
import { pinProblem, verifyPin } from '../lib/account';
import { backupAge, canShareFiles, downloadBackup, lastBackup, makeBackup, markBackedUp, openBackup, parseBackup, shareBackup, type BackupFile, type BackupKind } from '../lib/backup';
import { askPin } from './PinPrompt';
import type { AppState } from '../lib/types';
import type { BankState } from '../lib/bank';

const ago = (iso: string | null) => {
  if (!iso) return 'never';
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

/** Pick a backup file and put everything back. Used in settings and on the sign-in page. */
export function useRestore(onDone?: (kind: BackupKind) => void) {
  const { replace, flash } = useStore();
  const { setBank } = useBank();
  const input = useRef<HTMLInputElement>(null);
  const pick = () => input.current?.click();
  const onFile = async (file?: File) => {
    if (!file) return;
    let f: BackupFile;
    try { f = parseBackup(await file.text()); } catch (e) { flash('Can’t restore this file', (e as Error).message, 'warning'); return; }
    let data: unknown = null;
    const pin = await askPin({
      title: 'Enter the PIN for this backup',
      reason: `${f.label} · made ${new Date(f.createdAt).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}. It’s the PIN you had when you made the backup.`,
      confirm: 'Unlock backup',
      verify: async (p) => { data = await openBackup(f, p); return data !== null; },
    });
    if (pin === null || !data) return;
    if (!confirm(`Restore “${f.label}”? It replaces the ${f.kind === 'bank' ? 'lender workspace' : 'business data'} on this device.`)) return;
    if (f.kind === 'business') {
      const s = data as AppState;
      replace({ ...s, ui: { ...s.ui, locked: false } });
    } else {
      const b = data as BankState;
      setBank(() => ({ ...b, locked: false, setup: true }));
    }
    markBackedUp(f.kind, f.createdAt);
    flash('Backup restored', `${f.label} · from ${f.createdAt.slice(0, 10)}`, 'info');
    onDone?.(f.kind);
  };
  const el = <input ref={input} type="file" accept=".json,.centimo,application/json" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />;
  return { pick, el };
}

/** Back up and restore, for the business app or the lender workspace. */
export function BackupPanel({ kind }: { kind: BackupKind }) {
  const { state, flash } = useStore();
  const { bank } = useBank();
  const [last, setLast] = useState(() => lastBackup(kind));
  const [busy, setBusy] = useState(false);
  const share = canShareFiles();
  const restore = useRestore(() => setLast(lastBackup(kind)));
  const acct = kind === 'business' ? { salt: state.account.pinSalt, hash: state.account.pinHash } : { salt: bank.pinSalt, hash: bank.pinHash };
  const label = kind === 'business' ? `${state.profile.businessName || 'My business'} · ${state.account.name || state.profile.owner}` : `${bank.institution} · ${bank.officer || 'staff'}`;

  const make = async (to: 'file' | 'cloud') => {
    const pin = await askPin({
      title: acct.hash ? 'Lock the backup with your PIN' : 'Choose a PIN for this backup',
      reason: acct.hash ? 'The backup file is encrypted with your PIN. Anyone who finds it still needs the PIN to open it.' : 'You have no PIN yet. Choose 4–6 digits and write them down: you’ll need them to restore.',
      confirm: to === 'cloud' ? 'Save to cloud' : 'Download',
      verify: async (p) => (acct.hash ? verifyPin(p, acct.salt, acct.hash) : !pinProblem(p)),
    });
    if (pin === null) return;
    setBusy(true);
    try {
      const f = await makeBackup(kind, kind === 'business' ? state : bank, pin, label);
      if (to === 'cloud') {
        const r = await shareBackup(f);
        if (r === 'cancelled') { setBusy(false); return; }
        if (r === 'unsupported') { downloadBackup(f); flash('Downloaded instead', 'This browser can’t open the Share menu. Upload the downloaded file to Google Drive or iCloud yourself.', 'info'); }
        else flash('Backup sent', 'Saved where you chose (Google Drive, iCloud Drive, email…). It opens only with your PIN.', 'info');
      } else {
        downloadBackup(f);
        flash('Backup downloaded', 'Keep it somewhere safe, like Google Drive or iCloud. It opens only with your PIN.', 'info');
      }
      markBackedUp(kind, f.createdAt);
      setLast(f.createdAt);
    } finally { setBusy(false); }
  };

  return (
    <div className="backup-panel">
      <p className="backup-status"><History size={16} aria-hidden /> Last backup: <b>{ago(last)}</b></p>
      <p className="muted small">Your {kind === 'bank' ? 'workspace' : 'records'} live only on this {kind === 'bank' ? 'device' : 'phone'}. If it’s lost, reset or the browser clears its data, a backup is the only way to get them back. Backups are free and encrypted with your PIN.</p>
      <div className="backup-actions">
        <button className="btn" onClick={() => make('file')} disabled={busy}><Download size={16} aria-hidden /> Download backup</button>
        <button className="btn ghost" onClick={() => make('cloud')} disabled={busy} title={share ? 'Opens the Share menu' : 'Downloads the file to upload yourself'}><CloudUpload size={16} aria-hidden /> Save to Google Drive / iCloud</button>
        <button className="btn ghost" onClick={restore.pick}><HardDriveDownload size={16} aria-hidden /> Restore from a backup</button>
      </div>
      {restore.el}
      <p className="fine"><ShieldCheck size={13} aria-hidden /> Encrypted on this device (AES-256) before it’s saved. Centimo has no server and never sees your backup.{!share && ' On this browser, “Save to cloud” downloads the file so you can upload it.'}</p>
    </div>
  );
}

/** A slim reminder on the dashboards when the last backup is old or missing. */
export function BackupReminder({ kind, href }: { kind: BackupKind; href: string }) {
  const age = backupAge(kind);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(`centimo.backup.snooze.${kind}`) === '1');
  if (hidden || (age !== null && age < 7)) return null;
  return (
    <div className="backup-reminder">
      <ShieldCheck size={18} aria-hidden />
      <span><b>{age === null ? 'You haven’t backed up yet.' : `Last backup ${age} days ago.`}</b> If this {kind === 'bank' ? 'device' : 'phone'} is lost or reset, your {kind === 'bank' ? 'workspace' : 'books'} go with it.</span>
      <a className="btn sm" href={href}>Back up now</a>
      <button className="link" onClick={() => { sessionStorage.setItem(`centimo.backup.snooze.${kind}`, '1'); setHidden(true); }}>Later</button>
    </div>
  );
}
