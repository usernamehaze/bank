/**
 * "Ask for my PIN again." Money and personal pages, and actions like approving a loan, sharing
 * records or restoring a backup, ask for the PIN again even when the app is already unlocked —
 * so someone else using the same phone (a family member at the store) can't get in.
 * After a correct PIN you have a short grace period, unless you choose "every time".
 */
export type Scope = 'business' | 'bank';
export type ReauthMode = 'always' | '2m' | '10m';

const MODE_KEY = 'centimo.reauth';
const OK_KEY = (s: Scope) => `centimo.reauth.ok.${s}`;

export const MODES: { id: ReauthMode; label: string }[] = [
  { id: 'always', label: 'Every time' },
  { id: '2m', label: 'After 2 minutes' },
  { id: '10m', label: 'After 10 minutes' },
];

export const reauthMode = (): ReauthMode => { try { const m = localStorage.getItem(MODE_KEY); return m === 'always' || m === '10m' ? m : '2m'; } catch { return '2m'; } };
export const setReauthMode = (m: ReauthMode) => { try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ } };
const graceMs = (m = reauthMode()) => (m === 'always' ? 0 : m === '10m' ? 600_000 : 120_000);

export function markConfirmed(s: Scope, now = Date.now()) { try { sessionStorage.setItem(OK_KEY(s), String(now)); } catch { /* ignore */ } }
export function forgetConfirmed(s: Scope) { try { sessionStorage.removeItem(OK_KEY(s)); } catch { /* ignore */ } }

/** True when the PIN was entered recently enough to skip asking. */
export function recentlyConfirmed(s: Scope, now = Date.now()): boolean {
  const g = graceMs();
  if (!g) return false;
  try { const t = Number(sessionStorage.getItem(OK_KEY(s)) || 0); return now - t < g; } catch { return false; }
}
