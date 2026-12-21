import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Site from './Site';
import ForBanks from './ForBanks';
import PayPage from './PayPage';
import LenderPage from './LenderPage';
import Onboarding from './Onboarding';
import LockScreen from './LockScreen';
import Auth from './Auth';
import BankRoot from './bank/BankApp';
import { applyLook } from './lib/look';
import { captureShare } from './lib/shared';
import { PinPromptHost } from './components/PinPrompt';
import Splash from './components/Splash';
import { VerifyCodeHost } from './components/VerifyCode';
import { StoreProvider, useStore } from './lib/store';
import { BankProvider } from './lib/bankStore';
import { isStandalone } from './lib/device';
import { registerSW } from 'virtual:pwa-register';
import './styles.css';

// Keep the installed app up to date: check when it opens, when it comes back to the screen and every hour.
// A new version installs itself and the page reloads once, so nobody is stuck on an old copy.
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      window.setInterval(check, 60 * 60 * 1000);
    },
  });
}

/** Set once someone signs in, signs up or restores on this device. The home-screen app opens on sign-in until then. */
const SIGNED_IN = 'centimo.signedin';
const signedIn = () => { try { return localStorage.getItem(SIGNED_IN) === '1'; } catch { return true; } };
const markSignedIn = () => { try { localStorage.setItem(SIGNED_IN, '1'); } catch { /* private mode */ } };

/** The public website lives at "#/"; the app lives at "#/dashboard", "#/books", etc. */
const isHome = () => { const h = window.location.hash; return h === '' || h === '#' || h === '#/'; };
const isSiteRoute = () => isHome() && (!isStandalone() || !signedIn());

const isForBanks = () => window.location.hash.startsWith('#/for-banks');
const isPayRoute = () => window.location.hash.startsWith('#/pay');
const isLenderRoute = () => window.location.hash.startsWith('#/lender?');
const isAuthRoute = () => /^#\/(login|signup)/.test(window.location.hash);
const isBankRoute = () => /^#\/bank(\/|$|\?)/.test(window.location.hash);
const isSetupRoute = () => window.location.hash.startsWith('#/setup');
/** Opened from the home screen without having signed in here: go to the branded sign-in, not the dashboard. */
const needsSignIn = () => isStandalone() && !signedIn() && !isHome() && !isAuthRoute() && !isSetupRoute() && !isPayRoute() && !isLenderRoute() && !isForBanks();
if (needsSignIn()) window.location.replace('#/login');

function Root() {
  const { state } = useStore();
  const [site, setSite] = useState(isSiteRoute);
  const [pay, setPay] = useState(isPayRoute);
  const [lender, setLender] = useState(isLenderRoute);
  const [setup, setSetup] = useState(isSetupRoute);
  const [auth, setAuth] = useState(isAuthRoute);
  const [bank, setBank] = useState(isBankRoute);
  const [forBanks, setForBanks] = useState(isForBanks);
  useEffect(() => {
    let prev = window.location.hash;
    const on = () => {
      const from = prev; prev = window.location.hash;
      // Leaving sign-in / sign-up / setup for the app means someone signed in on this device.
      if (/^#\/(login|signup|setup)/.test(from) && !isAuthRoute() && !isSetupRoute() && !isHome()) markSignedIn();
      if (needsSignIn()) { window.location.replace('#/login'); return; }
      setSite(isSiteRoute());
      setPay(isPayRoute());
      setLender(isLenderRoute());
      setSetup(isSetupRoute());
      setAuth(isAuthRoute());
      setBank(isBankRoute());
      setForBanks(isForBanks());
      if (!window.location.hash.startsWith('#/') || window.location.hash === '#/' || isForBanks()) window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (pay) return <PayPage />;
  if (lender) return <LenderPage />;
  if (site) return <Site />;
  if (forBanks) return <ForBanks />;
  if (auth) return <Auth />;
  if (bank) return <BankRoot />;
  if (state.account.pinHash && state.ui.locked) return <LockScreen />;
  if (setup) return <Onboarding />;
  return <App />;
}

captureShare(); // a text or email shared from the phone goes to the scam scanner
applyLook(); // accent theme and menu layout before the first paint

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <BankProvider>
        <Root />
        {!isSiteRoute() && !isPayRoute() && !isLenderRoute() && !isForBanks() && <Splash />}
        <PinPromptHost />
        <VerifyCodeHost />
      </BankProvider>
    </StoreProvider>
  </React.StrictMode>,
);
