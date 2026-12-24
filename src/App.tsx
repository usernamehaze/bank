import { useEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bell, BookOpen, Bookmark, BookmarkPlus, Building2, ChevronDown, ChevronRight, ClipboardCheck, CloudLightning, Download, Eye, EyeOff, FileBarChart, FileCheck2,
  FilePlus2, Globe, GraduationCap, HandCoins, Home, Info, Landmark, LayoutGrid, Library, ListChecks, Lock, LogOut, Moon, Package, Palette, PanelLeftClose, PiggyBank, Plane, Plus, Receipt, Repeat, RotateCcw,
  ScanLine, Search, Send, Settings, Share2, ShieldAlert, ShieldCheck, ShoppingCart, Star, Store, Sun, TrendingUp, Truck, Upload, UserRound, Users, Wallet, WifiOff, X, type LucideIcon,
} from 'lucide-react';
import { useStore } from './lib/store';
import { timeAgo, today } from './lib/format';
import { useInstall, useOnline, useTheme } from './lib/device';
import { useLook } from './lib/look';
import { LookButton, openLook } from './components/LookMenu';
import { ongoingTasks, postDueRecurring, searchAll, setupTasks, type SearchResult } from './lib/accounting';
import { AllCaughtUp, Badge, Progress } from './components/ui';
import { InstallHelp } from './components/InstallHelp';
import { AskCentiButton, BusinessBuddy, askCenti } from './components/Buddy';
import { RailTips } from './components/RailTips';
import { BusinessCoach } from './components/Coach';
import { Mascot } from './components/Mascot';
import Dashboard from './pages/Dashboard';
import Bookkeeping from './pages/Bookkeeping';
import CreditScore from './pages/CreditScore';
import Loans from './pages/Loans';
import Remittance from './pages/Remittance';
import SendMoney from './pages/SendMoney';
import DisasterFund from './pages/DisasterFund';
import Security from './pages/Security';
import Pos from './pages/Pos';
import Inventory from './pages/Inventory';
import Invoices from './pages/Invoices';
import Tax from './pages/Tax';
import Reports from './pages/Reports';
import Filing, { useFilingSchedule } from './pages/Filing';
import Share from './pages/Share';
import LenderPortal from './pages/LenderPortal';
import Bills from './pages/Bills';
import Banking from './pages/Banking';
import Accounts from './pages/Accounts';
import Recurring from './pages/Recurring';
import Profile from './pages/Profile';
import Budgets from './pages/Budgets';
import StorePage from './pages/Store';
import { initials, verifyPin } from './lib/account';
import { usePill } from './components/usePill';
import { PinWall, requirePin } from './components/PinPrompt';
import { go, type RouteId } from './lib/nav';
import { handOver, openReceiptCamera } from './lib/pendingScan';

interface Route { id: RouteId; label: string; short: string; icon: LucideIcon; Page: ComponentType; blurb: string }

const ROUTES: Route[] = [
  { id: 'dashboard', label: 'Home', short: 'Home', icon: Home, Page: Dashboard, blurb: 'Your business at a glance' },
  { id: 'store', label: 'My store', short: 'Store', icon: Store, Page: StorePage, blurb: 'Sell, your products, utang and what you owe — all in one place' },
  { id: 'reports', label: 'Reports', short: 'Reports', icon: FileBarChart, Page: Reports, blurb: 'P&L, balance sheet, cash flow' },
  { id: 'banking', label: 'Bank transactions', short: 'Bank', icon: Landmark, Page: Banking, blurb: 'Review, categorise, bank rules' },
  { id: 'accounts', label: 'Chart of accounts', short: 'Accounts', icon: Library, Page: Accounts, blurb: 'Every account and balance' },
  { id: 'recurring', label: 'Recurring transactions', short: 'Recurring', icon: Repeat, Page: Recurring, blurb: 'Rent, bills and income that repeat' },
  { id: 'books', label: 'Bookkeeping', short: 'Books', icon: BookOpen, Page: Bookkeeping, blurb: 'Sales, expenses, receipts' },
  { id: 'bills', label: 'Bills & Suppliers', short: 'Bills', icon: Truck, Page: Bills, blurb: 'What you owe and when' },
  { id: 'invoices', label: 'Invoices & Utang', short: 'Utang', icon: Users, Page: Invoices, blurb: 'Who owes you, reminders' },
  { id: 'pos', label: 'Sell', short: 'Sell', icon: ShoppingCart, Page: Pos, blurb: 'Point of sale' },
  { id: 'inventory', label: 'Products & Inventory', short: 'Stock', icon: Package, Page: Inventory, blurb: 'Products & low-stock alerts' },
  { id: 'tax', label: 'Tax Helper', short: 'Tax', icon: Receipt, Page: Tax, blurb: 'Estimates & deadlines, PH and abroad' },
  { id: 'filing', label: 'Filing Center', short: 'Filing', icon: FileCheck2, Page: Filing, blurb: 'Returns prepared from your books, ready to file' },
  { id: 'credit', label: 'Credit Score', short: 'Score', icon: TrendingUp, Page: CreditScore, blurb: 'Your score and how to raise it' },
  { id: 'loans', label: 'Loans', short: 'Loans', icon: HandCoins, Page: Loans, blurb: 'Apply, review & repay' },
  { id: 'share', label: 'Share with Lender', short: 'Share', icon: Share2, Page: Share, blurb: 'You choose what a bank sees' },
  { id: 'lender', label: 'Lender Portal', short: 'Lender', icon: Building2, Page: LenderPortal, blurb: 'For banks: open shared reports' },
  { id: 'security', label: 'Security Center', short: 'Bantay', icon: ShieldCheck, Page: Security, blurb: 'Scam & attack protection' },
  { id: 'budgets', label: 'Budgets & Insights', short: 'Budgets', icon: PiggyBank, Page: Budgets, blurb: 'Monthly limits, spending insights and alerts' },
  { id: 'profile', label: 'Profile', short: 'Profile', icon: UserRound, Page: Profile, blurb: 'Your account, linked accounts, PIN and alerts' },
  { id: 'send', label: 'Send money', short: 'Send', icon: Send, Page: SendMoney, blurb: 'Pick who, type how much, check and pay' },
  { id: 'remit', label: 'OFW Remittance', short: 'Padala', icon: Plane, Page: Remittance, blurb: 'Budget and savings goals' },
  { id: 'fund', label: 'Disaster Fund', short: 'Fund', icon: CloudLightning, Page: DisasterFund, blurb: 'Typhoon fund & claims' },
];
const R = (id: RouteId) => ROUTES.find((r) => r.id === id)!;

const APPS: { id: string; label: string; icon: LucideIcon; items: RouteId[] }[] = [
  { id: 'accounting', label: 'Accounting', icon: BookOpen, items: ['banking', 'books', 'accounts', 'recurring'] },
  { id: 'tax', label: 'Tax', icon: Receipt, items: ['tax', 'filing'] },
  { id: 'lending', label: 'Lending', icon: Landmark, items: ['credit', 'loans', 'share', 'lender'] },
  { id: 'goals', label: 'Savings & Goals', icon: PiggyBank, items: ['budgets', 'remit', 'fund'] },
];

const NEW_MENU: { title: string; items: { label: string; icon: LucideIcon; href: string }[] }[] = [
  { title: 'Customers', items: [
    { label: 'Invoice', icon: FilePlus2, href: '#/invoices' }, { label: 'Utang (credit sale)', icon: Users, href: '#/store?tab=utang' },
    { label: 'Sale', icon: ShoppingCart, href: '#/store?tab=sell' }, { label: 'Receive payment', icon: Wallet, href: '#/store?tab=utang' },
  ] },
  { title: 'Suppliers', items: [
    { label: 'Bill', icon: Truck, href: '#/bills' }, { label: 'Expense', icon: Receipt, href: '#/books' },
    { label: 'Scan a receipt', icon: ScanLine, href: '#/books?scan' }, { label: 'Pay a bill', icon: HandCoins, href: '#/bills' },
  ] },
  { title: 'Other', items: [
    { label: 'Import bank statement', icon: Upload, href: '#/banking' }, { label: 'Recurring transaction', icon: Repeat, href: '#/recurring' },
    { label: 'Product', icon: Package, href: '#/store?tab=products' }, { label: 'Tax return', icon: FileCheck2, href: '#/filing' },
    { label: 'Loan application', icon: Landmark, href: '#/loans' }, { label: 'Check a link or text', icon: ShieldCheck, href: '#/security' },
  ] },
];

/** Pages that live inside My store; the menu highlights My store when one is open. */
const STORE_PAGES: RouteId[] = ['pos', 'inventory', 'invoices', 'bills'];
const navOf = (r: RouteId): RouteId => (STORE_PAGES.includes(r) ? 'store' : r);
const TABS: RouteId[] = ['dashboard', 'store', 'security'];
/** Money and personal pages: Centimo asks for the PIN again before opening them. */
export const PIN_PAGES: RouteId[] = ['banking', 'credit', 'loans', 'share', 'lender', 'filing', 'remit', 'profile'];
const DOCK_EXTRA: RouteId[] = ['books', 'reports', 'credit'];

const routeFromHash = (): RouteId => {
  const h = window.location.hash.replace('#/', '').split('?')[0] as RouteId;
  return ROUTES.some((r) => r.id === h) ? h : 'dashboard';
};

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => { if ((e.target as Element).closest?.('.mobile-sheet')) return; if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', on); document.removeEventListener('keydown', key); };
  }, [open, close]);
  return ref;
}

export default function App() {
  const { state, update, toasts, dismissToast, reset, flash } = useStore();
  const [route, setRoute] = useState<RouteId>(routeFromHash);
  const [menu, setMenu] = useState<null | 'bell' | 'new' | 'settings' | 'search'>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [theme, toggleTheme] = useTheme();
  const { mode, install } = useInstall();
  const online = useOnline();
  const current = R(route);
  const [openApps, setOpenApps] = useState<string[]>(() => APPS.filter((a) => a.items.includes(routeFromHash())).map((a) => a.id));
  const [bookmarksOpen, setBookmarksOpen] = useState(true);
  // The workspace builds itself in once per visit: menu slides in, cards rise, numbers count, bars grow.
  const [build, setBuild] = useState(() => { try { if (sessionStorage.getItem('centimo.build') && !/[?&]build/.test(window.location.hash)) return false; sessionStorage.setItem('centimo.build', '1'); } catch { /* private mode */ } return true; });
  useEffect(() => { if (!build) return; const t = setTimeout(() => setBuild(false), 2600); return () => clearTimeout(t); }, [build]);
  const close = useRef(() => setMenu(null)).current;
  const bellRef = useClickAway(menu === 'bell', close);
  const newRef = useClickAway(menu === 'new', close);
  const settingsRef = useClickAway(menu === 'settings', close);
  const searchRef = useClickAway(menu === 'search', close);
  const [look, setLook] = useLook();
  const collapsed = look.nav === 'rail';
  // Privacy hides peso amounts on every money page. Books and the chart of accounts stay open: you need the numbers there.
  const moneyPage = !['books', 'accounts', 'security', 'profile'].includes(route);
  const hideMoney = state.ui.privacy && moneyPage;
  const togglePrivacy = () => update((s) => ({ ...s, ui: { ...s.ui, privacy: !s.ui.privacy } }));
  const dock = look.nav === 'dock';
  // the old "collapse menu" choice, from before the look settings
  useEffect(() => { if (state.ui.sidebarCollapsed && !localStorage.getItem('centimo.look')) setLook({ nav: 'rail' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  usePill(navRef, pillRef, [route, openApps, bookmarksOpen, state.ui.bookmarks, collapsed]);
  const [hist, setHist] = useState<{ stack: RouteId[]; i: number }>(() => ({ stack: [routeFromHash()], i: 0 }));

  useEffect(() => {
    const on = () => {
      const r = routeFromHash();
      setRoute(r);
      setHist((h) => (h.stack[h.i] === r ? h : h.stack[h.i - 1] === r ? { ...h, i: h.i - 1 } : h.stack[h.i + 1] === r ? { ...h, i: h.i + 1 } : { stack: [...h.stack.slice(0, h.i + 1), r].slice(-30), i: Math.min(h.i + 1, 29) }));
      setMenu(null);
      setMoreOpen(false);
      setTasksOpen(false);
      const app = APPS.find((a) => a.items.includes(r));
      if (app) setOpenApps((o) => (o.includes(app.id) ? o : [...o, app.id]));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Post recurring transactions that came due since the app was last opened.
  useEffect(() => {
    const { entries, templates } = postDueRecurring(state.recurring, today());
    if (!entries.length) return;
    update((s) => ({ ...s, recurring: templates, entries: [...s.entries, ...entries.filter((e) => !s.entries.some((x) => x.id === e.id))] }));
    flash(`${entries.length} recurring transaction(s) posted`, entries.map((e) => e.note).slice(0, 3).join(', '));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "/" focuses search.
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { e.preventDefault(); searchInput.current?.focus(); }
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, []);

  const unread = state.alerts.filter((a) => !a.read);
  const critical = unread.some((a) => a.severity === 'critical');
  const Page = current.Page;

  const filing = useFilingSchedule();
  const toFile = filing.rows.filter((r) => ['overdue', 'due-soon', 'ready'].includes(r.status));
  const overdueReturns = toFile.filter((r) => r.status === 'overdue').length;
  const groups = useMemo(() => setupTasks(state), [state]);
  const allTasks = groups.flatMap((g) => g.tasks);
  const setupPct = allTasks.filter((t) => t.done).length / allTasks.length;
  const ongoing = useMemo(() => ongoingTasks(state, today(), toFile.length, overdueReturns), [state, toFile.length, overdueReturns]);

  const bookmarked = state.ui.bookmarks.includes(route);
  const toggleBookmark = (id: RouteId = route) => {
    const on = state.ui.bookmarks.includes(id);
    update((s) => ({ ...s, ui: { ...s.ui, bookmarks: on ? s.ui.bookmarks.filter((b) => b !== id) : [...s.ui.bookmarks, id] } }));
    flash(on ? 'Bookmark removed' : 'Bookmarked', `${R(id).label} ${on ? 'removed from' : 'added to'} your bookmarks.`);
  };
  const markAllRead = () => update((s) => ({ ...s, alerts: s.alerts.map((a) => ({ ...a, read: true })) }));
  const onInstall = async () => { if (mode === 'prompt') await install(); else setInstallHelp(true); };
  const onReset = async () => { if (confirm('Reset all data back to the demo store?') && await requirePin('business', state.account.pinSalt, state.account.pinHash, 'Enter your PIN to reset all data')) reset(); };
  const reviewCount = state.bankFeed.filter((t) => t.status === 'review').length;
  const logOut = () => {
    close();
    if (!state.account.pinHash) { go('profile'); flash('Set a PIN first', 'Logging out locks Centimo with your PIN. Set one under Security & PIN.', 'warning'); return; }
    update((s) => ({ ...s, ui: { ...s.ui, locked: true } }));
  };
  const app = APPS.find((a) => a.items.includes(route));
  const navLink = (id: RouteId, sub = false, mark = false) => {
    const r = R(id);
    return (
      <a key={id} href={`#/${id}`} className={`${id === navOf(route) ? 'active' : ''} ${sub ? 'sub' : ''}`} data-bm={mark || undefined} aria-current={id === navOf(route) && !mark ? 'page' : undefined} data-tip={collapsed ? r.label : undefined}>
        <r.icon size={sub ? 16 : 18} strokeWidth={2} /> <span className="nav-label">{r.label}</span>
        {id === 'security' && unread.length > 0 && <em className={`nav-count ${critical ? 'crit' : ''}`}>{unread.length}</em>}
        {id === 'banking' && reviewCount > 0 && <em className="nav-count">{reviewCount}</em>}
      </a>
    );
  };

  return (
    <div className={`shell ${build ? 'build' : ''} ${collapsed ? 'collapsed' : ''} ${dock ? 'dock' : ''} ${hideMoney ? 'hide-money' : ''}`}>
      {/* The receipt camera, always mounted so "Scan a receipt" can open it in the same tap */}
      <input id="scan-camera" type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { handOver(f); if (!window.location.hash.startsWith('#/books')) window.location.hash = '#/books?scan'; } }} />
      <aside className="sidebar">
        <a href="#/" className="brand" title="Back to website">
          <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={36} height={36} />
          <div className="nav-label"><strong>Centimo</strong><small>Every centimo counts</small></div>
        </a>
        <div className="new-wrap" ref={newRef}>
          <button className="new-btn" onClick={() => setMenu(menu === 'new' ? null : 'new')} aria-expanded={menu === 'new'} aria-haspopup="menu">
            <Plus size={18} /> <span className="nav-label">New</span>
          </button>
          {menu === 'new' && <div className="desktop-only"><NewMenu onClose={close} /></div>}
        </div>
        <AskCentiButton />
        <nav aria-label="Main" ref={navRef}>
          <span className="nav-pill" ref={pillRef} aria-hidden="true" />
          {navLink('dashboard')}
          {navLink('store')}
          <div className="nav-group">
            <button className="nav-toggle" onClick={() => setBookmarksOpen((o) => !o)} aria-expanded={bookmarksOpen} data-tip={collapsed ? 'Bookmarks' : undefined}>
              <Bookmark size={18} /> <span className="nav-label">Bookmarks</span> <ChevronDown size={15} className={`chev ${bookmarksOpen ? 'open' : ''}`} />
            </button>
            {bookmarksOpen && !collapsed && (
              <div className="nav-sub">
                {state.ui.bookmarks.filter((b) => ROUTES.some((r) => r.id === b)).map((b) => navLink(b as RouteId, true, true))}
                {!bookmarked && <button className="nav-add" onClick={() => toggleBookmark()}><BookmarkPlus size={15} /> Add this page</button>}
              </div>
            )}
          </div>
          {navLink('reports')}
          <span className="nav-heading">Apps</span>
          {APPS.map((a) => {
            const open = openApps.includes(a.id);
            const here = a.items.includes(route);
            return (
              <div key={a.id} className="nav-group">
                <button className={`nav-toggle ${here ? 'here' : ''}`} onClick={() => (collapsed ? go(a.items[0]) : setOpenApps((o) => (open ? o.filter((x) => x !== a.id) : [...o, a.id])))} aria-expanded={open} data-tip={collapsed ? a.label : undefined}>
                  <a.icon size={18} /> <span className="nav-label">{a.label}</span> <ChevronDown size={15} className={`chev ${open ? 'open' : ''}`} />
                </button>
                {open && !collapsed && <div className="nav-sub">{a.items.map((id) => navLink(id, true))}</div>}
              </div>
            );
          })}
          <span className="nav-heading">Protection</span>
          {navLink('security')}
          {navLink('profile')}
        </nav>
        <div className="sidebar-foot">
          <a href="#/bank" className="to-bank" title="Bank workspace"><Building2 size={16} /> <span className="nav-label">Bank workspace</span></a>
          <button onClick={() => setLook({ nav: collapsed ? 'sidebar' : 'rail' })} title={collapsed ? 'Expand menu' : 'Collapse menu'} aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}>
            <PanelLeftClose size={16} className={collapsed ? 'flip' : ''} /> <span className="nav-label">Collapse menu</span>
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <span className="mobile-logo"><img src="icons/icon.svg" alt="" width={32} height={32} /></span>
            <div className="biz">
              <b>{state.profile.businessName || 'Your business'}</b>
              <small>{current.label}</small>
            </div>
          </div>

          <div className="search" ref={searchRef}>
            <SearchBox inputRef={searchInput} open={menu === 'search'} setOpen={(o) => setMenu(o ? 'search' : null)} />
          </div>

          <div className="topbar-actions">
            <button className={`icon-btn desktop-only ${bookmarked ? 'on' : ''}`} onClick={() => toggleBookmark()} aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'} title={bookmarked ? 'Remove bookmark' : 'Bookmark this page'}>
              <Star size={18} fill={bookmarked ? 'currentColor' : 'none'} />
            </button>
            {moneyPage && (
              <button className={`icon-btn privacy-btn ${state.ui.privacy ? 'on' : ''}`} onClick={togglePrivacy} aria-pressed={state.ui.privacy} aria-label={state.ui.privacy ? 'Show money amounts' : 'Hide money amounts'} title={state.ui.privacy ? 'Show amounts' : 'Hide amounts'}>
                {state.ui.privacy ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            )}
            <button className="tasks-btn" onClick={() => setTasksOpen(true)} aria-label="Tasks">
              <ListChecks size={18} /> <span className="desktop-only">Tasks</span>
              {ongoing.length > 0 && <span className="bell-count">{ongoing.length}</span>}
            </button>
            <div className="bell-wrap" ref={bellRef}>
              <button className={`bell ${critical ? 'crit' : ''}`} onClick={() => setMenu(menu === 'bell' ? null : 'bell')} aria-label={`${unread.length} unread security alerts`}>
                <Bell size={20} />{unread.length > 0 && <span className="bell-count">{unread.length}</span>}
              </button>
              {menu === 'bell' && (
                <div className="bell-menu">
                  <div className="bell-head"><strong>Security alerts</strong><button className="link" onClick={markAllRead}>Mark all read</button></div>
                  {state.alerts.slice(0, 8).map((a) => (
                    <div key={a.id} className={`bell-item ${a.read ? '' : 'unread'}`}>
                      <Badge kind={a.severity} />
                      <div><b>{a.title}</b><p>{a.detail}</p><small>{timeAgo(a.time)} · {a.source}</small></div>
                    </div>
                  ))}
                  {state.alerts.length === 0 && <p className="empty">No alerts. You're safe for now.</p>}
                  <button className="btn block" onClick={() => { close(); go('security'); }}>Open Security Center</button>
                </div>
              )}
            </div>
            <LookButton theme={theme} toggleTheme={toggleTheme} />
            <a href="#/profile" className={`avatar ${route === 'profile' ? 'on' : ''}`} aria-label="Profile" title="Profile">{initials(state.account.name || state.profile.owner)}</a>
            <div className="bell-wrap desktop-only" ref={settingsRef}>
              <button className="icon-btn" onClick={() => setMenu(menu === 'settings' ? null : 'settings')} aria-label="Settings" aria-expanded={menu === 'settings'}><Settings size={19} /></button>
              {menu === 'settings' && (
                <div className="bell-menu settings-menu" role="menu">
                  <strong>{state.profile.businessName}</strong>
                  <small className="muted">{state.profile.owner} · {state.profile.role ?? 'Owner'}</small>
                  <a href="#/profile" onClick={close}><UserRound size={16} /> Profile & linked accounts</a>
                  <a href="#/setup"><ClipboardCheck size={16} /> Business setup</a>
                  <button onClick={() => { close(); askCenti('tutorials'); }}><GraduationCap size={16} /> Tutorials</button>
                  <button onClick={() => { close(); openLook(); }}><Palette size={16} /> Theme & layout</button>
                  <button onClick={toggleTheme}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
                  {mode !== 'installed' && <button onClick={onInstall}><Download size={16} /> Install app</button>}
                  <button onClick={onReset}><RotateCcw size={16} /> Reset demo data</button>
                  <a href="#/"><Globe size={16} /> Website</a>
                  <button onClick={logOut}><LogOut size={16} /> Log out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        {!online && <div className="offline-bar"><WifiOff size={16} /> You’re offline — everything still works and saves on this device.</div>}

        <main className="content" key={route}>
          {route === 'dashboard' && (
            <div className="page-head trail-only"><div className="crumbs"><ol aria-label="Breadcrumb"><li>Centimo</li><li aria-current="page">Home</li></ol></div></div>
          )}
          {route !== 'dashboard' && (
            <div className="page-head">
              <div className="crumbs">
                <button className="icon-btn sm" onClick={() => history.back()} disabled={hist.i === 0} aria-label="Back"><ArrowLeft size={15} /></button>
                <button className="icon-btn sm" onClick={() => history.forward()} disabled={hist.i >= hist.stack.length - 1} aria-label="Forward"><ArrowRight size={15} /></button>
                <ol aria-label="Breadcrumb">
                  <li><a href="#/dashboard">Centimo</a></li>
                  {app && <li><a href={`#/${app.items[0]}`}>{app.label}</a></li>}
                  {STORE_PAGES.includes(route) && <li><a href="#/store">My store</a></li>}
                  <li aria-current="page">{current.label}</li>
                </ol>
              </div>
              <h1>{current.label}</h1><small className="muted">{current.blurb}</small>
            </div>
          )}
          {state.account.pinHash && PIN_PAGES.includes(route)
            ? <PinWall key={route} scope="business" what={current.label} verify={(p) => verifyPin(p, state.account.pinSalt, state.account.pinHash)}><Page /></PinWall>
            : <Page />}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="tabbar" aria-label="Main">
        {TABS.slice(0, 2).map((id) => <TabLink key={id} id={id} route={route} />)}
        {/* the floating dock on a computer has room for more */}
        {DOCK_EXTRA.map((id) => <TabLink key={id} id={id} route={route} className="dock-extra" badge={id === 'banking' ? reviewCount : 0} />)}
        <button className="tab-new" onClick={() => setMenu('new')} aria-label="New"><span><Plus size={26} /></span></button>
        <TabLink id="security" route={route} badge={unread.length} crit={critical} />
        <button className={moreOpen || !TABS.includes(navOf(route)) ? 'on' : ''} onClick={() => setMoreOpen(true)}>
          <span className="tab-icon"><LayoutGrid size={22} /></span>More
        </button>
      </nav>
      {menu === 'new' && (
        <div className="sheet-backdrop mobile-sheet" onClick={close}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="New" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <NewMenu onClose={close} inline />
          </div>
        </div>
      )}

      {moreOpen && (
        <div className="sheet-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="row-between"><h3>More</h3><button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close"><X size={18} /></button></div>
            {[{ id: 'main', label: 'Main', items: ['reports'] as RouteId[] }, ...APPS].map((a) => (
              <div key={a.id}>
                <span className="sheet-heading">{a.label}</span>
                <div className="sheet-grid">
                  {a.items.map((id) => {
                    const r = R(id);
                    return (
                      <a key={id} href={`#/${id}`} className={route === id ? 'on' : ''}>
                        <span className="sheet-icon"><r.icon size={22} /></span><b>{r.label}</b><small>{r.blurb}</small>
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="sheet-list">
              <a href="#/profile"><UserRound size={18} /> Profile & linked accounts <ChevronRight size={16} /></a>
              <button onClick={() => { setMoreOpen(false); setTasksOpen(true); }}><ListChecks size={18} /> Tasks & setup <ChevronRight size={16} /></button>
              <a href="#/setup"><ClipboardCheck size={18} /> Business setup <ChevronRight size={16} /></a>
              <button onClick={() => { setMoreOpen(false); askCenti('tutorials'); }}><span className="sheet-mascot"><Mascot head size={22} /></span> Tutorials with Centi <ChevronRight size={16} /></button>
              {mode !== 'installed' && <button onClick={onInstall}><Download size={18} /> Install app on this phone <ChevronRight size={16} /></button>}
              <button onClick={() => { setMoreOpen(false); openLook(); }}><Palette size={18} /> Theme & layout <ChevronRight size={16} /></button>
              <button onClick={onReset}><RotateCcw size={18} /> Reset demo data <ChevronRight size={16} /></button>
              <a href="#/"><Globe size={18} /> Visit website <ChevronRight size={16} /></a>
              <button onClick={() => { setMoreOpen(false); logOut(); }}>{state.account.pinHash ? <LogOut size={18} /> : <Lock size={18} />} Log out <ChevronRight size={16} /></button>
            </div>
          </div>
        </div>
      )}

      {tasksOpen && (
        <div className="drawer-backdrop" onClick={() => setTasksOpen(false)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Tasks" onClick={(e) => e.stopPropagation()}>
            <TasksPanel groups={groups} pct={setupPct} ongoing={ongoing} onClose={() => setTasksOpen(false)} />
          </aside>
        </div>
      )}

      {installHelp && <InstallHelp onClose={() => setInstallHelp(false)} />}

      <RailTips />
      <BusinessBuddy />
      <BusinessCoach />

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

function TabLink({ id, route, badge = 0, crit = false, className = '' }: { id: RouteId; route: RouteId; badge?: number; crit?: boolean; className?: string }) {
  const r = R(id);
  const on = navOf(route) === id;
  return (
    <a href={`#/${id}`} className={`${on ? 'on' : ''} ${className}`} title={r.label} aria-current={on ? 'page' : undefined}>
      <span className="tab-icon"><r.icon size={22} />{badge > 0 && <i className={crit ? 'crit' : ''}>{badge}</i>}</span>
      {r.short}
    </a>
  );
}

function NewMenu({ onClose, inline = false }: { onClose: () => void; inline?: boolean }) {
  return (
    <div className={inline ? 'new-menu inline' : 'new-menu'} role="menu">
      {NEW_MENU.map((col) => (
        <div key={col.title}>
          <span className="new-heading">{col.title}</span>
          {col.items.map((it) => (
            <a key={it.label} href={it.href} role="menuitem" onClick={(e) => { if (it.href === '#/books?scan') { e.preventDefault(); openReceiptCamera(); } onClose(); }}><it.icon size={16} /> {it.label}</a>
          ))}
        </div>
      ))}
    </div>
  );
}

function SearchBox({ inputRef, open, setOpen }: { inputRef: RefObject<HTMLInputElement>; open: boolean; setOpen: (o: boolean) => void }) {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const results: SearchResult[] = useMemo(() => searchAll(state, q, ROUTES.map((r) => ({ id: r.id, label: r.label, blurb: r.blurb }))), [state, q]);
  const pick = (r?: SearchResult) => {
    if (!r) return;
    window.location.hash = r.href.slice(1);
    setQ('');
    setOpen(false);
    inputRef.current?.blur();
  };
  return (
    <>
      <label className="search-box">
        <Search size={17} />
        <input
          ref={inputRef} value={q} placeholder="Navigate or find transactions, customers, suppliers, reports" aria-label="Search"
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQ(e.target.value); setSel(0); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === 'Enter') pick(results[sel]);
            if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur(); }
          }}
        />
        <kbd className="desktop-only">/</kbd>
      </label>
      {open && (
        <div className="search-results" role="listbox">
          {!q.trim() && (
            <>
              <span className="new-heading">Jump to</span>
              {(['banking', 'bills', 'invoices', 'reports', 'filing', 'security'] as RouteId[]).map((id) => {
                const r = R(id);
                return <button key={id} onMouseDown={(e) => e.preventDefault()} onClick={() => pick({ kind: 'Page', label: r.label, sub: r.blurb, href: `#/${id}` })}><r.icon size={15} /> {r.label}</button>;
              })}
            </>
          )}
          {q.trim() && results.length === 0 && <p className="empty">No matches for “{q}”.</p>}
          {results.map((r, i) => (
            <button key={r.kind + r.label + i} className={i === sel ? 'sel' : ''} role="option" aria-selected={i === sel} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)} onMouseEnter={() => setSel(i)}>
              <span className="kind">{r.kind}</span>
              <span><b>{r.label}</b><small>{r.sub}</small></span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function TasksPanel({ groups, pct, ongoing, onClose }: { groups: ReturnType<typeof setupTasks>; pct: number; ongoing: ReturnType<typeof ongoingTasks>; onClose: () => void }) {
  const [tab, setTab] = useState<'setup' | 'ongoing'>(pct >= 1 ? 'ongoing' : 'setup');
  const [open, setOpen] = useState<string | null>(groups.find((g) => g.tasks.some((t) => !t.done))?.id ?? null);
  return (
    <>
      <div className="row-between drawer-head">
        <h3>Tasks</h3>
        <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="seg">
        <button className={tab === 'setup' ? 'on' : ''} onClick={() => setTab('setup')}>Setup</button>
        <button className={tab === 'ongoing' ? 'on' : ''} onClick={() => setTab('ongoing')}>Ongoing ({ongoing.length})</button>
      </div>
      {tab === 'setup' ? (
        <>
          <div className="setup-progress">
            <b>Get Centimo ready to use</b>
            <small className="muted">{Math.round(pct * 100)}% complete</small>
            <Progress value={pct} />
          </div>
          {groups.map((g) => {
            const done = g.tasks.filter((t) => t.done).length;
            const isOpen = open === g.id;
            return (
              <div key={g.id} className="task-group">
                <button className="task-group-head" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen}>
                  <span><b>{g.title}</b><small className="muted">{done}/{g.tasks.length} done</small></span>
                  <ChevronDown size={16} className={`chev ${isOpen ? 'open' : ''}`} />
                </button>
                {isOpen && (
                  <ul>
                    {g.tasks.map((t) => (
                      <li key={t.id} className={t.done ? 'done' : ''}>
                        <span className="tick">{t.done ? '✓' : ''}</span>
                        <a href={t.href}>{t.label}</a>
                        {!t.done && <ChevronRight size={15} />}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <a className="btn ghost block" href="#/setup"><ClipboardCheck size={16} /> Edit business details</a>
        </>
      ) : (
        <ul className="ongoing">
          {ongoing.length === 0 && <li><AllCaughtUp /></li>}
          {ongoing.map((t) => (
            <li key={t.id}>
              <a href={t.href}>
                <Badge kind={t.severity} />
                <span><b>{t.label}</b><small className="muted">{t.detail}</small></span>
                <ChevronRight size={15} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
