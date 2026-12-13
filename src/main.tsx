import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Site from './Site';
import PayPage from './PayPage';
import { StoreProvider } from './lib/store';
import { isStandalone } from './lib/device';
import './styles.css';

/** The public website lives at "#/"; the app lives at "#/dashboard", "#/books", etc. */
const isSiteRoute = () => {
  const h = window.location.hash;
  return (h === '' || h === '#' || h === '#/') && !isStandalone();
};

const isPayRoute = () => window.location.hash.startsWith('#/pay');

function Root() {
  const [site, setSite] = useState(isSiteRoute);
  const [pay, setPay] = useState(isPayRoute);
  useEffect(() => {
    const on = () => {
      setSite(isSiteRoute());
      setPay(isPayRoute());
      if (!window.location.hash.startsWith('#/') || window.location.hash === '#/') window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (pay) return <PayPage />;
  return site ? <Site /> : <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <Root />
    </StoreProvider>
  </React.StrictMode>,
);
