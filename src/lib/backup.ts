/**
 * Backup and restore. A backup is one file holding all your Centimo data, locked with your PIN
 * (AES-GCM, key from PBKDF2 with 250,000 rounds). You can keep it on the phone, or save it to
 * Google Drive, iCloud Drive or email through the phone's Share menu: whoever finds the file
 * still needs the PIN. Restoring puts everything back, on this phone or a new one.
 */
export type BackupKind = 'business' | 'bank';

export interface BackupFile {
  app: 'centimo';
  kind: BackupKind;
  version: 1;
  createdAt: string;
  /** Shown before unlocking, so you know which backup it is. No money figures. */
  label: string;
  salt: string;
  iv: string;
  data: string;
}

const ROUNDS = 250_000;
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
const chunked = (u: Uint8Array) => { let out = ''; for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(out); };

async function keyFrom(pin: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function makeBackup(kind: BackupKind, data: unknown, pin: string, label: string, now = new Date()): Promise<BackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(pin, salt);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return { app: 'centimo', kind, version: 1, createdAt: now.toISOString(), label, salt: b64(salt), iv: b64(iv), data: chunked(enc) };
}

/** Read a backup file's outside (no PIN needed). Throws a plain-language error if it isn't one. */
export function parseBackup(text: string): BackupFile {
  let f: Partial<BackupFile>;
  try { f = JSON.parse(text); } catch { throw new Error("This file isn't a Centimo backup."); }
  if (f.app !== 'centimo' || !f.data || !f.salt || !f.iv || (f.kind !== 'business' && f.kind !== 'bank')) throw new Error("This file isn't a Centimo backup.");
  if (f.version !== 1) throw new Error('This backup is from a newer version of Centimo. Update the app first.');
  return f as BackupFile;
}

/** Unlock a backup with its PIN. Returns null when the PIN is wrong. */
export async function openBackup<T = unknown>(f: BackupFile, pin: string): Promise<T | null> {
  try {
    const key = await keyFrom(pin, unb64(f.salt));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv) }, key, unb64(f.data));
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch { return null; }
}

export const backupName = (f: BackupFile) => `centimo-${f.kind}-backup-${f.createdAt.slice(0, 10)}.centimo.json`;

const LAST = (k: BackupKind) => `centimo.backup.last.${k}`;
export const lastBackup = (k: BackupKind): string | null => { try { return localStorage.getItem(LAST(k)); } catch { return null; } };
export const markBackedUp = (k: BackupKind, when = new Date().toISOString()) => { try { localStorage.setItem(LAST(k), when); } catch { /* ignore */ } };

/** Days since the last backup, or null if never. */
export function backupAge(k: BackupKind, now = Date.now()): number | null {
  const t = lastBackup(k);
  return t ? Math.floor((now - Date.parse(t)) / 86_400_000) : null;
}

/** Save the file on this device. */
export function downloadBackup(f: BackupFile) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: backupName(f) });
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const canShareFiles = () => {
  try { return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['x'], 'x.json', { type: 'application/json' })] }); } catch { return false; }
};

/** Save to the cloud through the phone's Share menu (Google Drive, iCloud Drive, Gmail…). */
export async function shareBackup(f: BackupFile): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([JSON.stringify(f)], backupName(f), { type: 'application/json' });
  if (!canShareFiles() || !navigator.canShare({ files: [file] })) return 'unsupported';
  try { await navigator.share({ files: [file], title: 'Centimo backup', text: 'My Centimo backup. It opens only with my PIN.' }); return 'shared'; }
  catch (e) { return (e as Error).name === 'AbortError' ? 'cancelled' : 'unsupported'; }
}
