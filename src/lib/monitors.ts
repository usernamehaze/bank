/**
 * Real-time fraud & cyber-attack monitors for transfers and logins.
 * Each check returns zero or more alerts with a severity and a plain-language explanation.
 */
import type { GeoPoint, LoginEvent, Severity, Transfer } from './types';
import { mean, stdev } from './finance';
import { php } from './format';

export interface Detection {
  severity: Severity;
  title: string;
  detail: string;
  rule: string;
}

const MIN = 60_000;

/* ---------------- Transactions ---------------- */

export interface TransferContext {
  history: Transfer[]; // previous transfers (any order)
  balanceBefore: number;
  lastCredentialChange?: string; // ISO time of last password/PIN/phone change
}

export function checkTransfer(tx: Transfer, ctx: TransferContext): Detection[] {
  const out: Detection[] = [];
  const t = new Date(tx.time).getTime();
  const past = ctx.history.filter((h) => h.id !== tx.id && new Date(h.time).getTime() <= t);
  const amounts = past.map((p) => p.amount);
  const avg = mean(amounts);
  const sd = stdev(amounts);
  const knownRecipient = past.some((p) => p.recipient.trim().toLowerCase() === tx.recipient.trim().toLowerCase());

  if (amounts.length >= 3 && tx.amount > Math.max(avg * 3, avg + 3 * sd) && tx.amount >= 5000) {
    out.push({
      severity: 'warning',
      rule: 'amount-spike',
      title: 'Unusually large transfer',
      detail: `${php(tx.amount)} is much higher than your usual ${php(avg)} transfer.`,
    });
  }

  if (!knownRecipient && tx.amount >= 10000) {
    out.push({
      severity: 'warning',
      rule: 'new-recipient',
      title: 'Large transfer to a new recipient',
      detail: `First time sending to "${tx.recipient}". Confirm the person and account by calling them first.`,
    });
  }

  const hour = new Date(tx.time).getHours();
  if (hour >= 0 && hour < 5 && tx.amount >= 3000) {
    out.push({
      severity: 'info',
      rule: 'odd-hours',
      title: 'Transfer at unusual hours',
      detail: `Sent at ${new Date(tx.time).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}. Scammers often act late at night.`,
    });
  }

  const recent = past.filter((p) => t - new Date(p.time).getTime() <= 10 * MIN);
  if (recent.length >= 2) {
    out.push({
      severity: 'critical',
      rule: 'rapid-fire',
      title: 'Rapid series of transfers',
      detail: `${recent.length + 1} transfers within 10 minutes — a sign your account may be taken over or you are being pressured.`,
    });
  }

  if (ctx.balanceBefore > 0 && tx.amount / ctx.balanceBefore >= 0.8 && tx.amount >= 5000) {
    out.push({
      severity: 'critical',
      rule: 'account-drain',
      title: 'Transfer would empty your account',
      detail: `This sends ${Math.round((tx.amount / ctx.balanceBefore) * 100)}% of your balance. Account-draining is the #1 pattern in fraud cases.`,
    });
  }

  if (ctx.lastCredentialChange) {
    const since = t - new Date(ctx.lastCredentialChange).getTime();
    if (since >= 0 && since <= 60 * MIN && tx.amount >= 3000) {
      out.push({
        severity: 'critical',
        rule: 'post-credential-change',
        title: 'Transfer right after a security change',
        detail: 'Your password, PIN or phone number was changed within the last hour. If that was not you, freeze your account now.',
      });
    }
  }

  return out;
}

/* ---------------- Logins / cyber attacks ---------------- */

/** Great-circle distance in km. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const BRUTE_FORCE_THRESHOLD = 5; // failed attempts
export const BRUTE_FORCE_WINDOW_MIN = 15;
export const MAX_TRAVEL_KMH = 900; // faster than a commercial jet = impossible

export function checkLogin(ev: LoginEvent, history: LoginEvent[], knownDevices: string[]): Detection[] {
  const out: Detection[] = [];
  const t = new Date(ev.time).getTime();
  const past = history.filter((h) => h.id !== ev.id && new Date(h.time).getTime() <= t);

  // Brute force / credential stuffing: many failures in a short window.
  const recentFails = [...past, ev].filter((h) => !h.success && t - new Date(h.time).getTime() <= BRUTE_FORCE_WINDOW_MIN * MIN);
  if (!ev.success && recentFails.length === BRUTE_FORCE_THRESHOLD) {
    out.push({
      severity: 'critical',
      rule: 'brute-force',
      title: 'Possible brute-force attack',
      detail: `${recentFails.length} failed login attempts in ${BRUTE_FORCE_WINDOW_MIN} minutes. Account temporarily locked. Change your password if this was not you.`,
    });
  }

  if (ev.success) {
    // Success right after a burst of failures = password may have been guessed.
    const failsBefore = past.filter((h) => !h.success && t - new Date(h.time).getTime() <= BRUTE_FORCE_WINDOW_MIN * MIN);
    if (failsBefore.length >= 3) {
      out.push({
        severity: 'critical',
        rule: 'success-after-failures',
        title: 'Login succeeded after many failed attempts',
        detail: `Someone got in after ${failsBefore.length} wrong passwords. If this was not you, your password may have been guessed.`,
      });
    }

    if (!knownDevices.includes(ev.device)) {
      out.push({
        severity: 'warning',
        rule: 'new-device',
        title: 'New device signed in',
        detail: `"${ev.device}" from ${ev.location.city}. If you don't recognize this, log it out and change your password.`,
      });
    }

    const lastOk = [...past].filter((h) => h.success).sort((a, b) => b.time.localeCompare(a.time))[0];
    if (lastOk) {
      const km = haversineKm(lastOk.location, ev.location);
      const hours = Math.max((t - new Date(lastOk.time).getTime()) / 3_600_000, 1 / 60);
      if (km > 100 && km / hours > MAX_TRAVEL_KMH) {
        out.push({
          severity: 'critical',
          rule: 'impossible-travel',
          title: 'Impossible travel detected',
          detail: `Login from ${ev.location.city} only ${Math.round(hours * 60)} min after ${lastOk.location.city} (${Math.round(km)} km away). Someone else may be using your account.`,
        });
      }
    }
  }

  return out;
}
