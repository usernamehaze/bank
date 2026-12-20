import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  AlertTriangle, Briefcase, Building2, GraduationCap, ChevronRight, ClipboardList, FileSearch, Globe, HandCoins, Info, LayoutDashboard, LayoutGrid, Lock, LogOut, Moon, Palette, PanelLeftClose, Settings, ShieldAlert, ShieldCheck, Sun, Users, X, type LucideIcon,
} from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/device';
import { useLook } from '../lib/look';
import { LookButton, openLook } from '../components/LookMenu';
import { earlyWarnings } from '../lib/bank';
import { initials, verifyPin } from '../lib/account';
import { PinWall } from '../components/PinPrompt';
import { php, today } from '../lib/format';
import { usePill } from '../components/usePill';
import Auth from '../Auth';
import BankOnboarding from './BankOnboarding';
import Portfolio from './Portfolio';
import Desk from './Desk';
import Applications from './Applications';
import Borrowers from './Borrowers';
import Collections from './Collections';
import Warnings from './Warnings';
import Protection from './Protection';
import SharedReports from './SharedReports';
import BankSettings from './BankSettings';
import { AskCentiButton, Buddy, askCenti } from '../components/Buddy';
import { RailTips } from '../components/RailTips';
import { Coach } from '../components/Coach';
import { Mascot } from '../components/Mascot';
import { bankBriefing, bankRespond } from '../lib/bankBuddy';
import { BANK_NUDGES, BANK_TOURS } from '../lib/bankTours';
import { pickNudge } from '../lib/tours';

export type BankRoute = 'desk' | 'portfolio' | 'applications' | 'borrowers' | 'collections' | 'warnings' | 'protection' | 'reports' | 'settings';
interface R { id: BankRoute; label: string; short: string; icon: LucideIcon; Page: ComponentType; blurb: string; group: string; /** Only for this kind of staff. */ for?: 'officer' | 'manager' }
export const BANK_ROUTES: R[] = [
  { id: 'desk', label: 'My desk', short: 'Desk', icon: Briefcase, Page: Desk, blurb: 'Your work today: decide, check, collect', group: 'Overview', for: 'officer' },
  { id: 'portfolio', label: 'Bank dashboard', short: 'Dashboard', icon: LayoutDashboard, Page: Portfolio, blurb: 'The whole loan book, risk and your team', group: 'Overview', for: 'manager' },
  { id: 'applications', label: 'Applications', short: 'Apply', icon: ClipboardList, Page: Applications, blurb: 'Review, decide and disburse', group: 'Lending' },
  { id: 'borrowers', label: 'Borrowers', short: 'Borrowers', icon: Users, Page: Borrowers, blurb: 'Every member with a loan or application', group: 'Lending' },
  { id: 'collections', label: 'Collections', short: 'Collect', icon: HandCoins, Page: Collections, blurb: 'Due this week, overdue and paid', group: 'Lending' },
  { id: 'warnings', label: 'Early warnings', short: 'Warnings', icon: AlertTriangle, Page: Warnings, blurb: 'Signals before a loan goes bad', group: 'Risk' },
  { id: 'protection', label: 'Member protection', short: 'Protect', icon: ShieldCheck, Page: Protection, blurb: 'Scams aimed at your members', group: 'Risk' },
  { id: 'reports', label: 'Shared reports', short: 'Reports', icon: FileSearch, Page: SharedReports, blurb: 'Open a report a business shared with you', group: 'Risk' },
  { id: 'settings', label: 'Settings', short: 'Settings', icon: Settings, Page: BankSettings, blurb: 'Institution, staff PIN and demo data', group: 'Workspace' },
];
/** Managers and treasurers see the whole bank; officers, analysts and collectors get their own desk. */
/** Pages with personal or institution-wide data ask for the staff PIN again. */
const PIN_PAGES: BankRoute[] = ['settings', 'reports'];
export const isManager = (role: string) => /manager|treasurer|head|director|president/i.test(role);
export const homeOf = (role: string): BankRoute => (isManager(role) ? 'portfolio' : 'desk');
const forRole = (role: string) => BANK_ROUTES.filter((r) => !r.for || r.for === (isManager(role) ? 'manager' : 'officer'));
const tabsFor = (role: string): BankRoute[] => [homeOf(role), 'applications', 'collections', 'warnings'];

const routeOf = (): BankRoute | 'login' | 'signup' | 'setup' => {
  const h = window.location.hash.replace(/^#\/bank\/?/, '').split(/[/?]/)[0];
  if (h === 'login' || h === 'signup' || h === 'setup') return h;
  return (BANK_ROUTES.some((r) => r.id === h) ? h : 'home') as BankRoute;
};
export const bankGo = (id: BankRoute, query = '') => { window.location.hash = `#/bank/${id}${query}`; };

export default function BankRoot() {
  return <BankGate />;
}

function BankGate() {
  const { bank } = useBank();
  const [route, setRoute] = useState(routeOf);
  useEffect(() => {
    const on = () => { setRoute(routeOf()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // Staff who registered but have not finished the 4 setup steps.
  if (bank.pinHash && !bank.setup && !bank.locked) return <BankOnboarding />;
  if (route === 'setup' && bank.pinHash && !bank.locked) return <BankOnboarding />;
  if (!bank.setup || (bank.pinHash && bank.locked) || route === 'login' || route === 'signup' || route === 'setup')
    return <Auth initialRole="bank" initialMode={route === 'signup' || (!bank.pinHash && route === 'setup') ? 'up' : 'in'} />;
  return <BankShell route={(route as string) === 'home' ? homeOf(bank.role) : (route as BankRoute)} />;
}

const bankRoute = () => window.location.hash.replace(/^#\/bank\/?/, '').split(/[/?]/)[0];

function BankShell({ route }: { route: BankRoute }) {
  const { bank, setBank, loans, borrowers } = useBank();
  const { toasts, dismissToast } = useStore();
  const [theme, toggleTheme] = useTheme();
  const [more, setMore] = useState(false);
  const [look, setLook] = useLook();
  const collapsed = look.nav === 'rail';
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  usePill(navRef, pillRef, [route]);
  const cur = BANK_ROUTES.find((r) => r.id === route)!;
  const Page = cur.Page;
  const pending = loans.filter((l) => l.status === 'submitted' || l.status === 'review').length;
  const warnings = earlyWarnings({ loans, borrowers }, today(), php).filter((w) => w.severity === 'critical' && !bank.reviewedSignals.includes(w.id)).length;
  const lock = () => setBank((s) => ({ ...s, locked: true }));
  const count = (id: BankRoute) => (id === 'applications' ? pending : id === 'warnings' ? warnings : 0);
  useEffect(() => { setMore(false); }, [route]);
  const view = { bank, loans, borrowers };

  const routes = forRole(bank.role);
  const TABS = tabsFor(bank.role);
  const home = homeOf(bank.role);
  const groups = [...new Set(routes.map((r) => r.group))];
  return (
    <div className={`shell bank-shell ${collapsed ? 'collapsed' : ''} ${look.nav === 'dock' ? 'dock' : ''}`}>
      <aside className="sidebar">
        <a href="#/" className="brand" title="Back to website">
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={36} height={36} />
          <div className="nav-label"><strong>Centimo</strong><small>for Lenders</small></div>
        </a>
        <div className="bank-inst"><Building2 size={16} /><span><b>{bank.institution}</b><small>{bank.officer} · {bank.role}</small></span></div>
        <AskCentiButton label="Ask Centi about loans…" />
        <nav aria-label="Bank workspace" ref={navRef}>
          <span className="nav-pill" ref={pillRef} aria-hidden="true" />
          {groups.map((g) => (
            <div key={g} className="nav-group">
              <span className="nav-heading">{g}</span>
              {routes.filter((r) => r.group === g).map((r) => (
                <a key={r.id} href={`#/bank/${r.id}`} className={r.id === route ? 'active' : ''} aria-current={r.id === route ? 'page' : undefined} data-tip={collapsed ? r.label : undefined}>
                  <r.icon size={18} /> <span className="nav-label">{r.label}</span>
                  {count(r.id) > 0 && <em className={`nav-count ${r.id === 'warnings' ? 'crit' : ''}`}>{count(r.id)}</em>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button onClick={() => askCenti('tutorials')}><GraduationCap size={16} /> <span className="nav-label">Tutorials</span></button>
          <a href="#/dashboard" className="bank-switch"><LayoutGrid size={16} /> <span className="nav-label">Business app</span></a>
          <button onClick={lock} title={collapsed ? 'Sign out' : undefined}><LogOut size={16} /> <span className="nav-label">Sign out</span></button>
          <button onClick={() => setLook({ nav: collapsed ? 'sidebar' : 'rail' })} title={collapsed ? 'Expand menu' : 'Collapse menu'} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}>
            <PanelLeftClose size={16} className={collapsed ? 'flip' : ''} /> <span className="nav-label">Collapse menu</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <span className="mobile-logo"><img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={32} height={32} /></span>
            <div className="biz"><b>{bank.institution}</b><small>{cur.label}</small></div>
          </div>
          <div className="topbar-actions">
            <span className="bank-badge desktop-only"><ShieldCheck size={15} /> Lender workspace</span>
            <LookButton theme={theme} toggleTheme={toggleTheme} />
            <button className="icon-btn desktop-only" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
            {bank.pinHash && <button className="icon-btn desktop-only" onClick={lock} aria-label="Lock" title="Lock"><Lock size={18} /></button>}
            <a href="#/bank/settings" className={`avatar ${route === 'settings' ? 'on' : ''}`} aria-label="Settings" title={bank.officer}>{initials(bank.officer)}</a>
          </div>
        </header>
        <main className="content" key={route}>
          {(route === 'portfolio' || route === 'desk') && (
            <div className="page-head trail-only"><div className="crumbs"><ol aria-label="Breadcrumb"><li>{bank.institution}</li><li>{cur.group}</li><li aria-current="page">{cur.label}</li></ol></div></div>
          )}
          {route !== 'portfolio' && route !== 'desk' && (
            <div className="page-head">
              <div className="crumbs"><ol aria-label="Breadcrumb"><li><a href={`#/bank/${home}`}>{bank.institution}</a></li><li>{cur.group}</li><li aria-current="page">{cur.label}</li></ol></div>
              <h1>{cur.label}</h1><small className="muted">{cur.blurb}</small>
            </div>
          )}
          {bank.pinHash && PIN_PAGES.includes(route)
            ? <PinWall key={route} scope="bank" what={cur.label} verify={(p) => verifyPin(p, bank.pinSalt, bank.pinHash)}><Page /></PinWall>
            : <Page />}
        </main>
      </div>

      <nav className="tabbar" aria-label="Bank workspace">
        {TABS.map((id) => {
          const r = BANK_ROUTES.find((x) => x.id === id)!;
          return (
            <a key={id} href={`#/bank/${id}`} className={route === id ? 'on' : ''} aria-current={route === id ? 'page' : undefined}>
              <span className="tab-icon"><r.icon size={22} />{count(id) > 0 && <i className={id === 'warnings' ? 'crit' : ''}>{count(id)}</i>}</span>{r.short}
            </a>
          );
        })}
        {routes.filter((r) => !TABS.includes(r.id) && r.id !== 'settings').map((r) => (
          <a key={r.id} href={`#/bank/${r.id}`} className={`dock-extra ${route === r.id ? 'on' : ''}`} title={r.label}><span className="tab-icon"><r.icon size={22} /></span>{r.short}</a>
        ))}
        <button className={more || !TABS.includes(route) ? 'on' : ''} onClick={() => setMore(true)}><span className="tab-icon"><LayoutGrid size={22} /></span>More</button>
      </nav>
      {more && (
        <div className="sheet-backdrop" onClick={() => setMore(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="row-between"><h3>{bank.institution}</h3><button className="icon-btn" onClick={() => setMore(false)} aria-label="Close"><X size={18} /></button></div>
            <div className="sheet-grid">
              {routes.filter((r) => !TABS.includes(r.id)).map((r) => (
                <a key={r.id} href={`#/bank/${r.id}`}><span className="sheet-icon"><r.icon size={22} /></span><b>{r.label}</b><small>{r.blurb}</small></a>
              ))}
            </div>
            <div className="sheet-list">
              <button onClick={() => { setMore(false); askCenti('tutorials'); }}><span className="sheet-mascot"><Mascot head size={22} /></span> Tutorials with Centi <ChevronRight size={16} /></button>
              <button onClick={() => { setMore(false); openLook(); }}><Palette size={18} /> Theme & layout <ChevronRight size={16} /></button>
              <a href="#/dashboard"><LayoutGrid size={18} /> Switch to the business app <ChevronRight size={16} /></a>
              <a href="#/"><Globe size={18} /> Website <ChevronRight size={16} /></a>
              <button onClick={lock}><LogOut size={18} /> Sign out <ChevronRight size={16} /></button>
            </div>
          </div>
        </div>
      )}
      <RailTips />
      <Buddy
        greet={() => bankBriefing(view, today())}
        reply={(q) => bankRespond(view, q, today())}
        subtitle="Your lending buddy · works offline"
        placeholder={'Try "who is late?" or a borrower\'s name'}
      />
      <Coach
        tours={BANK_TOURS}
        progress={bank.tour ?? {}}
        setProgress={(fn) => setBank((b) => ({ ...b, tour: fn(b.tour ?? {}) }))}
        nudge={pickNudge(BANK_NUDGES, view, bank.tour ?? {})}
        routeKey={() => bankRoute() || home}
        storageKey="centi.bank.nudged"
      />
      <div className="toasts" aria-live="assertive">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.severity}`} role="alert">
            <div className="toast-icon">{t.severity === 'critical' ? <ShieldAlert size={22} /> : t.severity === 'warning' ? <AlertTriangle size={22} /> : <Info size={22} />}</div>
            <div><b>{t.title}</b><p>{t.detail}</p></div>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
