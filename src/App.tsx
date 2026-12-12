import { useEffect, useRef, useState } from 'react';
import { useStore } from './lib/store';
import { timeAgo } from './lib/format';
import { Badge } from './components/ui';
import Dashboard from './pages/Dashboard';
import Bookkeeping from './pages/Bookkeeping';
import CreditScore from './pages/CreditScore';
import Loans from './pages/Loans';
import Remittance from './pages/Remittance';
import DisasterFund from './pages/DisasterFund';
import Security from './pages/Security';
import { go, type RouteId } from './lib/nav';

const ROUTES: { id: RouteId; label: string; icon: string; Page: () => JSX.Element }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠', Page: Dashboard },
  { id: 'books', label: 'Bookkeeping', icon: '📒', Page: Bookkeeping },
  { id: 'credit', label: 'Credit Score', icon: '📈', Page: CreditScore },
  { id: 'loans', label: 'Loans', icon: '🏦', Page: Loans },
  { id: 'remit', label: 'OFW Remittance', icon: '✈️', Page: Remittance },
  { id: 'fund', label: 'Disaster Fund', icon: '🌀', Page: DisasterFund },
  { id: 'security', label: 'Security Center', icon: '🛡️', Page: Security },
];

const routeFromHash = (): RouteId => {
  const h = window.location.hash.replace('#/', '') as RouteId;
  return ROUTES.some((r) => r.id === h) ? h : 'dashboard';
};

export default function App() {
  const { state, update, toasts, dismissToast, reset } = useStore();
  const [route, setRoute] = useState<RouteId>(routeFromHash);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => {
      setRoute(routeFromHash());
      setBellOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    if (!bellOpen) return;
    const close = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [bellOpen]);

  const unread = state.alerts.filter((a) => !a.read);
  const critical = unread.some((a) => a.severity === 'critical');
  const current = ROUTES.find((r) => r.id === route)!;
  const Page = current.Page;

  const markAllRead = () => update((s) => ({ ...s, alerts: s.alerts.map((a) => ({ ...a, read: true })) }));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">₱</span>
          <div>
            <strong>Puhunan</strong>
            <small>Negosyo + Bantay</small>
          </div>
        </div>
        <nav>
          {ROUTES.map((r) => (
            <a key={r.id} href={`#/${r.id}`} className={r.id === route ? 'active' : ''}>
              <span aria-hidden>{r.icon}</span> {r.label}
              {r.id === 'security' && unread.length > 0 && <em className={`nav-count ${critical ? 'crit' : ''}`}>{unread.length}</em>}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          Demo data stays in this browser only.
          <button onClick={() => { if (confirm('Reset all data back to the demo store?')) reset(); }}>Reset demo data</button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{current.label}</h1>
            <small>{state.profile.businessName} · {state.profile.location}</small>
          </div>
          <div className="bell-wrap" ref={bellRef}>
            <button className={`bell ${critical ? 'crit' : ''}`} onClick={() => setBellOpen((o) => !o)} aria-label={`${unread.length} unread security alerts`}>
              🔔{unread.length > 0 && <span className="bell-count">{unread.length}</span>}
            </button>
            {bellOpen && (
              <div className="bell-menu">
                <div className="bell-head">
                  <strong>Security alerts</strong>
                  <button className="link" onClick={markAllRead}>Mark all read</button>
                </div>
                {state.alerts.slice(0, 8).map((a) => (
                  <div key={a.id} className={`bell-item ${a.read ? '' : 'unread'}`}>
                    <Badge kind={a.severity} />
                    <div>
                      <b>{a.title}</b>
                      <p>{a.detail}</p>
                      <small>{timeAgo(a.time)} · {a.source}</small>
                    </div>
                  </div>
                ))}
                {state.alerts.length === 0 && <p className="empty">No alerts. You're safe for now.</p>}
                <button className="btn block" onClick={() => { setBellOpen(false); go('security'); }}>Open Security Center</button>
              </div>
            )}
          </div>
        </header>

        <main className="content">
          <Page />
        </main>
      </div>

      <div className="toasts" aria-live="assertive">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.severity}`} role="alert">
            <div className="toast-icon">{t.severity === 'critical' ? '🚨' : t.severity === 'warning' ? '⚠️' : 'ℹ️'}</div>
            <div>
              <b>{t.title}</b>
              <p>{t.detail}</p>
            </div>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
