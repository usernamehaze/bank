import { useEffect, useState } from 'react';
import { HandCoins, Package, ShoppingCart, Truck } from 'lucide-react';
import { useStore } from '../lib/store';
import { php, today } from '../lib/format';
import { invoiceBalance } from '../lib/invoices';
import { billBalance } from '../lib/accounting';
import Pos from './Pos';
import Inventory from './Inventory';
import Invoices from './Invoices';
import Bills from './Bills';
import { QuickAdd } from '../components/QuickAdd';

type Tab = 'sell' | 'products' | 'utang' | 'bills';
const TABS: { id: Tab; label: string; hint: string; icon: typeof Package }[] = [
  { id: 'sell', label: 'Sell', hint: 'Ring up a sale', icon: ShoppingCart },
  { id: 'products', label: 'My products', hint: 'Prices and stock left', icon: Package },
  { id: 'utang', label: 'Utang', hint: 'Who owes you', icon: HandCoins },
  { id: 'bills', label: 'What I owe', hint: 'Suppliers and bills', icon: Truck },
];

const tabFromHash = (): Tab => {
  const m = window.location.hash.match(/tab=(sell|products|utang|bills)/);
  return (m?.[1] as Tab) ?? 'sell';
};

/** One place for the shop: selling, products, utang and bills. */
export default function Store() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>(tabFromHash);
  useEffect(() => {
    const on = () => setTab(tabFromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const pick = (t: Tab) => { setTab(t); history.replaceState(null, '', `#/store?tab=${t}`); };

  const t = today();
  const owedToMe = state.invoices.filter((i) => !i.voided).reduce((a, i) => a + invoiceBalance(i), 0);
  const lowStock = state.products.filter((p) => p.stock <= p.reorderLevel).length;
  const billsDue = state.bills.filter((b) => billBalance(b) > 0 && b.dueDate <= t).length;
  const counts: Partial<Record<Tab, string>> = {
    products: lowStock ? `${lowStock} low` : undefined,
    utang: owedToMe ? php(owedToMe) : undefined,
    bills: billsDue ? `${billsDue} due` : undefined,
  };

  return (
    <div className="store-page">
      <div className="store-tabs" role="tablist" aria-label="My store">
        {TABS.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'on' : ''} onClick={() => pick(x.id)}>
            <x.icon size={18} aria-hidden />
            <span><b>{x.label}</b><small>{x.hint}</small></span>
            {counts[x.id] && <em>{counts[x.id]}</em>}
          </button>
        ))}
      </div>
      <QuickAdd kind={tab} key={tab} />
      <div role="tabpanel">
        {tab === 'sell' && <Pos />}
        {tab === 'products' && <Inventory />}
        {tab === 'utang' && <Invoices />}
        {tab === 'bills' && <Bills />}
      </div>
    </div>
  );
}
