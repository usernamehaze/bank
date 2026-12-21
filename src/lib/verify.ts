import type { Account } from './types';

/** How long a confirmed mobile number or email stays confirmed before we ask again. */
export const VERIFY_DAYS = 30;
/** A code works for 5 minutes, 5 tries, and can be re-sent after 30 seconds. */
export const CODE_TTL_MS = 5 * 60_000;
export const CODE_TRIES = 5;
export const RESEND_MS = 30_000;

export const channelOf = (contact = ''): 'email' | 'sms' => (/@/.test(contact) ? 'email' : 'sms');
const norm = (s = '') => (/@/.test(s) ? s.trim().toLowerCase() : s.replace(/\D/g, '').replace(/^63/, '0'));

/** 0917•••4567 or ro•••@gmail.com: enough to recognise, not enough to copy. */
export function maskContact(contact = ''): string {
  const c = contact.trim();
  if (!c) return '';
  if (/@/.test(c)) {
    const [user, domain] = c.split('@');
    return `${user.slice(0, 2)}${'•'.repeat(Math.max(3, user.length - 2))}@${domain}`;
  }
  const d = c.replace(/\D/g, '');
  return d.length <= 4 ? '•'.repeat(d.length) : `${d.slice(0, 4)}•••${d.slice(-4)}`;
}

/** True when this account's current mobile number or email was confirmed with a code in the last 30 days. */
export function isVerified(a: { contact?: string; contactCheck?: Account['contactCheck'] }, now = Date.now()): boolean {
  const c = a.contactCheck;
  if (!c || !a.contact || norm(c.contact) !== norm(a.contact)) return false;
  return now - new Date(c.at).getTime() < VERIFY_DAYS * 86_400_000;
}

/** A random 6-digit code. */
export function newCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}
