import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  Bell, BookOpen, Building2, FileCheck2, Share2, ChevronRight, CloudLightning, Download, FileBarChart, Globe, Home, Landmark, LayoutGrid, Moon, Package, Plane, Receipt,
  RotateCcw, ShieldCheck, ShoppingCart, Sun, TrendingUp, Users, WifiOff, X, type LucideIcon, ShieldAlert, AlertTriangle, Info } from 'lucide-react';
import { useStore } from './lib/store';
import { timeAgo } from './lib/format';
import { useInstall, useOnline, useTheme } from './lib/device';
import { Badge } from './components/ui';
import { InstallHelp } from './components/InstallHelp';
import Dashboard from './pages/Dashboard';
import Bookkeeping from './pages/Bookkeeping';
import CreditScore from './pages/CreditScore';
import Loans from './pages/Loans';
import Remittance from './pages/Remittance';
import DisasterFund from './pages/DisasterFund';
import Security from './pages/Security';
import Pos from './pages/Pos';
import Inventory from './pages/Inventory';
import Invoices from './pages/Invoices';
import Tax from './pages/Tax';
import Reports from './pages/Reports';
import Filing from './pages/Filing';
import Share from './pages/Share';
import LenderPortal from './pages/LenderPortal';
import { go, type RouteId } from './lib/nav';

interface Route {
  id: RouteId;
  label: string;
  short: string;
  icon: LucideIcon;
  Page: ComponentType;
  blurb: string;
  group: 'Negosyo' | 'Finance' | 'Pamilya' | 'Bantay';
}

const ROUTES: Route[] = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: Home, Page: Dashboard, blurb: 'Your business at a glance', group: 'Negosyo' },
  { id: 'pos', label: 'Sell', short: 'Sell', icon: ShoppingCart, Page: Pos, blurb: 'Point of sale', group: 'Negosyo' },
  { id: 'inventory', label: 'Inventory', short: 'Stock', icon: Package, Page: Inventory, blurb: 'Products & low-stock alerts', group: 'Negosyo' },
  { id: 'invoices', label: 'Invoices & Utang', short: 'Utang', icon: Users, Page: Invoices, blurb: 'Who owes you, reminders', group: 'Negosyo' },
  { id: 'books', label: 'Bookkeeping', short: 'Books', icon: BookOpen, Page: Bookkeeping, blurb: 'Sales, expenses, receipts', group: 'Negosyo' },
  { id: 'reports', label: 'Financial Reports', short: 'Reports', icon: FileBarChart, Page: Reports, blurb: 'P&L, balance sheet, cash flow', group: 'Finance' },
  { id: 'tax', label: 'Tax Helper', short: 'Tax', icon: Receipt, Page: Tax, blurb: 'Estimates & deadlines, PH and abroad', group: 'Finance' },
  { id: 'filing', label: 'Filing Center', short: 'Filing', icon: FileCheck2, Page: Filing, blurb: 'Auto-prepared tax returns, file & pay', group: 'Finance' },
  { id: 'share', label: 'Share with Lender', short: 'Share', icon: Share2, Page: Share, blurb: 'You choose what a bank sees', group: 'Finance' },
  { id: 'credit', label: 'Credit Score', short: 'Score', icon: TrendingUp, Page: CreditScore, blurb: 'Your score and how to raise it', group: 'Finance' },
  { id: 'loans', label: 'Loans', short: 'Loans', icon: Landmark, Page: Loans, blurb: 'Apply, review & repay', group: 'Finance' },
  { id: 'lender', label: 'Lender Portal', short: 'Lender', icon: Building2, Page: LenderPortal, blurb: 'For banks: open shared reports', group: 'Finance' },
  { id: 'remit', label: 'OFW Remittance', short: 'Padala', icon: Plane, Page: Remittance, blurb: 'Budget and savings goals', group: 'Pamilya' },
  { id: 'fund', label: 'Disaster Fund', short: 'Fund', icon: CloudLightning, Page: DisasterFund, blurb: 'Typhoon fund & claims', group: 'Pamilya' },
  { id: 'security', label: 'Security Center', short: 'Bantay', icon: ShieldCheck, Page: Security, blurb: 'Scam & attack protection', group: 'Bantay' },
];

const GROUPS = ['Negosyo', 'Finance', 'Pamilya', 'Bantay'] as const;

const TABS: RouteId[] = ['dashboard', 'pos', 'books', 'security'];

const routeFromHash = (): RouteId => {
  const h = window.location.hash.replace('#/', '') as RouteId;
  return ROUTES.some((r) => r.id === h) ? h : 'dashboard';
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Maayong aga' : h < 18 ? 'Maayong hapon' : 'Maayong gab-i';
};

export default function App() {
  const { state, update, toasts, dismissToast, reset } = useStore();
  const [route, setRoute] = useState<RouteId>(routeFromHash);
  const [bellOpen, setBellOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const { mode, install } = useInstall();
  const online = useOnline();
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => {
      setRoute(routeFromHash());
      setBellOpen(false);
      setMoreOpen(false);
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
  const firstName = state.profile.owner.split(' ')[0];

  const markAllRead = () => update((s) => ({ ...s, alerts: s.alerts.map((a) => ({ ...a, read: true })) }));
  const onInstall = async () => {
    if (mode === 'prompt') await install();
    else setInstallHelp(true);
  };
  const onReset = () => {
    if (confirm('Reset all data back to the demo store?')) reset();
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <a href="#/" className="brand" title="Back to website">
          <img src="icons/icon.svg" alt="" width={40} height={40} />
          <div>
            <strong>Puhunan</strong>
            <small>Negosyo + Bantay</small>
          </div>
        </a>
        <nav aria-label="Main">
          {GROUPS.map((g) => (
            <div key={g} className="nav-group">
              <span className="nav-heading">{g}</span>
              {ROUTES.filter((r) => r.group === g).map((r) => (
                <a key={r.id} href={`#/${r.id}`} className={r.id === route ? 'active' : ''} aria-current={r.id === route ? 'page' : undefined}>
                  <r.icon size={18} strokeWidth={2} /> {r.label}
                  {r.id === 'security' && unread.length > 0 && <em className={`nav-count ${critical ? 'crit' : ''}`}>{unread.length}</em>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          {mode !== 'installed' && <button onClick={onInstall}><Download size={16} /> Install app</button>}
          <button onClick={toggleTheme}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
          <button onClick={onReset}><RotateCcw size={16} /> Reset demo data</button>
          <a href="#/"><Globe size={16} /> Website</a>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <span className="mobile-logo"><img src="icons/icon.svg" alt="" width={32} height={32} /></span>
            <div>
              <small className="mobile-only">{route === 'dashboard' ? `${greeting()}, ${firstName}!` : current.blurb}</small>
              <h1>{route === 'dashboard' ? <><span className="desktop-only">Dashboard</span><span className="mobile-only">{state.profile.businessName.split("'")[0]}’s</span></> : current.label}</h1>
              <small className="desktop-only">{state.profile.businessName} · {state.profile.location}</small>
            </div>
          </div>
          <div className="topbar-actions">
            <button className="icon-btn desktop-only" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
            <div className="bell-wrap" ref={bellRef}>
              <button className={`bell ${critical ? 'crit' : ''}`} onClick={() => setBellOpen((o) => !o)} aria-label={`${unread.length} unread security alerts`}>
                <Bell size={20} />{unread.length > 0 && <span className="bell-count">{unread.length}</span>}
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
          </div>
        </header>

        {!online && <div className="offline-bar"><WifiOff size={16} /> You’re offline — everything still works and saves on this device.</div>}

        <main className="content" key={route}>
          <Page />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="tabbar" aria-label="Main">
        {TABS.map((id) => {
          const r = ROUTES.find((x) => x.id === id)!;
          return (
            <a key={id} href={`#/${id}`} className={route === id ? 'on' : ''} aria-current={route === id ? 'page' : undefined}>
              <span className="tab-icon"><r.icon size={22} />{id === 'security' && unread.length > 0 && <i className={critical ? 'crit' : ''}>{unread.length}</i>}</span>
              {r.short}
            </a>
          );
        })}
        <button className={moreOpen || !TABS.includes(route) ? 'on' : ''} onClick={() => setMoreOpen(true)}>
          <span className="tab-icon"><LayoutGrid size={22} /></span>More
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="row-between">
              <h3>More</h3>
              <button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <div className="sheet-grid">
              {ROUTES.filter((r) => !TABS.includes(r.id)).map((r) => (
                <a key={r.id} href={`#/${r.id}`} className={route === r.id ? 'on' : ''}>
                  <span className="sheet-icon"><r.icon size={22} /></span>
                  <b>{r.label}</b>
                  <small>{r.blurb}</small>
                </a>
              ))}
            </div>
            <div className="sheet-list">
              {mode !== 'installed' && <button onClick={onInstall}><Download size={18} /> Install app on this phone <ChevronRight size={16} /></button>}
              <button onClick={toggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'} <ChevronRight size={16} /></button>
              <button onClick={onReset}><RotateCcw size={18} /> Reset demo data <ChevronRight size={16} /></button>
              <a href="#/"><Globe size={18} /> Visit website <ChevronRight size={16} /></a>
            </div>
          </div>
        </div>
      )}

      {installHelp && <InstallHelp onClose={() => setInstallHelp(false)} />}

      <div className="toasts" aria-live="assertive">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.severity}`} role="alert">
            <div className="toast-icon">{t.severity === 'critical' ? <ShieldAlert size={22} /> : t.severity === 'warning' ? <AlertTriangle size={22} /> : <Info size={22} />}</div>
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
