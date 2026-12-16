/**
 * Messages shared to Centimo from the phone.
 *
 * When Centimo is installed on Android, it shows up in the Share menu of Messages,
 * Gmail, Messenger and other apps (the manifest's share_target). Sharing a text or
 * email opens Centimo at "./?title=…&text=…&url=…"; we keep it for the scam scanner,
 * clean the address bar and go to the Security Center, which scans it straight away.
 * The same link works from an iPhone Shortcut ("Open URL" with ?text=).
 */
const KEY = 'centimo.shared';

export interface SharedMessage { text: string; sender: string }

/** Turn the share fields into one message. Email apps put the subject in title. */
export function sharedFromParams(q: URLSearchParams): SharedMessage | null {
  const title = (q.get('title') ?? '').trim();
  const text = (q.get('text') ?? '').trim();
  const url = (q.get('url') ?? '').trim();
  const sender = (q.get('from') ?? '').trim();
  const parts = [title && text && !text.startsWith(title) ? `Subject: ${title}` : title && !text ? title : '', text, url && !text.includes(url) ? url : ''].filter(Boolean);
  const body = parts.join('\n\n').slice(0, 5000);
  return body ? { text: body, sender: sender.slice(0, 80) } : null;
}

/** Call once before the app renders. */
export function captureShare(): void {
  const q = new URLSearchParams(window.location.search);
  const msg = sharedFromParams(q);
  if (!msg) return;
  try { sessionStorage.setItem(KEY, JSON.stringify(msg)); } catch { /* private mode: nothing to keep */ }
  window.history.replaceState(null, '', `${window.location.pathname}#/security`);
  // Centi keeps its tips to itself while you read the result; they come back on the next page.
  try { sessionStorage.setItem(QUIET_KEY, '1'); } catch { /* ignore */ }
  window.addEventListener('hashchange', () => { try { sessionStorage.removeItem(QUIET_KEY); } catch { /* ignore */ } }, { once: true });
}

const QUIET_KEY = 'centimo.shared.quiet';
/** True while you're reading a message you just shared, so no tip covers it. */
export const sharedQuiet = () => { try { return !!sessionStorage.getItem(QUIET_KEY); } catch { return false; } };

/** The Security Center takes the shared message once. */
export function takeShared(): SharedMessage | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    return JSON.parse(raw) as SharedMessage;
  } catch { return null; }
}

export const hasShared = () => { try { return !!sessionStorage.getItem(KEY); } catch { return false; } };
