import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Site from './Site';
import PayPage from './PayPage';
import LenderPage from './LenderPage';
import { StoreProvider } from './lib/store';
import { isStandalone } from './lib/device';
import './styles.css';

/** The public website lives at "#/"; the app lives at "#/dashboard", "#/books", etc. */
const isSiteRoute = () => {
  const h = window.location.hash;
  return (h === '' || h === '#' || h === '#/') && !isStandalone();
};

const isPayRoute = () => window.location.hash.startsWith('#/pay');
const isLenderRoute = () => window.location.hash.startsWith('#/lender?');

function Root() {
  const [site, setSite] = useState(isSiteRoute);
  const [pay, setPay] = useState(isPayRoute);
  const [lender, setLender] = useState(isLenderRoute);
  useEffect(() => {
    const on = () => {
      setSite(isSiteRoute());
      setPay(isPayRoute());
      setLender(isLenderRoute());
      if (!window.location.hash.startsWith('#/') || window.location.hash === '#/') window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (pay) return <PayPage />;
  if (lender) return <LenderPage />;
  return site ? <Site /> : <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <Root />
    </StoreProvider>
  </React.StrictMode>,
);
