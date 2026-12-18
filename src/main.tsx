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
import { StoreProvider, useStore } from './lib/store';
import { BankProvider } from './lib/bankStore';
import { isStandalone } from './lib/device';
import './styles.css';

/** The public website lives at "#/"; the app lives at "#/dashboard", "#/books", etc. */
const isSiteRoute = () => {
  const h = window.location.hash;
  return (h === '' || h === '#' || h === '#/') && !isStandalone();
};

const isForBanks = () => window.location.hash.startsWith('#/for-banks');
const isPayRoute = () => window.location.hash.startsWith('#/pay');
const isLenderRoute = () => window.location.hash.startsWith('#/lender?');
const isAuthRoute = () => /^#\/(login|signup)/.test(window.location.hash);
const isBankRoute = () => /^#\/bank(\/|$|\?)/.test(window.location.hash);
const isSetupRoute = () => window.location.hash.startsWith('#/setup');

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
    const on = () => {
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
        <PinPromptHost />
      </BankProvider>
    </StoreProvider>
  </React.StrictMode>,
);
