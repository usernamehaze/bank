import { jurisdictionOf } from './jurisdictions';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AlertSource, AppState, SecurityAlert, Severity } from './types';
import { seedState } from './seed';
import { setCurrency, today, uid } from './format';
import { withCashAnchor } from './books';

const KEY = 'centimo.state.v1';
const OLD_KEY = 'puhunan.state.v1'; // before the rename; read once so existing data carries over

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (raw) {
      // Fill in anything added in newer versions (e.g. invoices, products) with demo defaults.
      const saved = JSON.parse(raw) as Partial<AppState>;
      const seed = seedState();
      return { ...seed, ...saved, profile: { ...seed.profile, ...saved.profile }, ui: { ...seed.ui, ...saved.ui, locked: saved.ui?.locked || !!saved.account?.pinHash }, account: { ...seed.account, ...saved.account } } as AppState;
    }
  } catch {
    /* corrupted storage → fall back to demo data */
  }
  return seedState();
}

export interface Toast {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
}

export interface NewAlert {
  severity: Severity;
  title: string;
  detail: string;
}

interface Store {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  notify: (source: AlertSource, alerts: NewAlert[]) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
  /** Show a short pop-up without adding it to the security alert log. */
  flash: (title: string, detail?: string, severity?: Severity) => void;
  reset: () => void;
  /** Replace all data (used by onboarding to start fresh or load the demo). */
  replace: (next: AppState) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => withCashAnchor(load(), today()));
  // Amounts follow the business's currency. Set during render so every child formats with it.
  const j = jurisdictionOf(state.tax.country);
  setCurrency(state.tax.currency ?? j.currency, j.locale);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), []);

  const dismissToast = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notify = useCallback(
    (source: AlertSource, alerts: NewAlert[]) => {
      if (!alerts.length) return;
      const now = new Date().toISOString();
      const created: SecurityAlert[] = alerts.map((a) => ({ ...a, id: uid(), time: now, source, read: false }));
      setState((s) => ({ ...s, alerts: [...created, ...s.alerts].slice(0, 200) }));
      setToasts((t) => [...created.map(({ id, severity, title, detail }) => ({ id, severity, title, detail })), ...t].slice(0, 4));
      created.forEach((a) => {
        timers.current.push(window.setTimeout(() => dismissToast(a.id), a.severity === 'critical' ? 9000 : 6000));
      });
      // Browser/OS notification for critical alerts, if the user allowed it.
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        created.filter((a) => a.severity === 'critical').forEach((a) => showDeviceAlert(a.title, a.detail));
      }
    },
    [dismissToast],
  );

  const flash = useCallback(
    (title: string, detail = '', severity: Severity = 'info') => {
      const id = uid();
      setToasts((t) => [{ id, severity, title, detail }, ...t].slice(0, 4));
      timers.current.push(window.setTimeout(() => dismissToast(id), 4000));
    },
    [dismissToast],
  );

  const reset = useCallback(() => setState(seedState()), []);
  const replace = useCallback((next: AppState) => setState(withCashAnchor(next, today())), []);

  return <Ctx.Provider value={{ state, update, notify, toasts, dismissToast, flash, reset, replace }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** A phone/desktop notification. Android only shows them through the service worker. */
export function showDeviceAlert(title: string, body: string) {
  const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'centimo-scam' };
  const direct = () => { try { new Notification(title, opts); } catch { /* not allowed here */ } };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification(title, opts) : direct())).catch(direct);
  } else direct();
}
