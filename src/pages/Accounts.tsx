import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useStore } from '../lib/store';
import { chartOfAccounts, type AccountType } from '../lib/accounting';
import { download, php2, toCSV, today } from '../lib/format';
import { Card } from '../components/ui';
import { BooksCheckCard } from '../components/BooksCheck';

const PLAIN: Record<AccountType, string> = { Asset: 'What you own', Liability: 'What you owe', Equity: 'Yours after paying debts', Income: 'Money you earned', 'Cost of sales': 'What your goods cost', Expense: 'Running costs' };

const TYPES: AccountType[] = ['Asset', 'Liability', 'Equity', 'Income', 'Cost of sales', 'Expense'];
const PLURAL: Record<AccountType, string> = { Asset: 'assets', Liability: 'liabilities', Equity: 'equity', Income: 'income', 'Cost of sales': 'cost of sales', Expense: 'expenses' };
const LINK: Partial<Record<string, string>> = {
  'Accounts receivable': '#/invoices', 'Accounts payable': '#/bills', Inventory: '#/inventory', 'Bank & e-wallet': '#/banking', 'Loans payable': '#/loans', 'Emergency fund': '#/fund',
};

export default function Accounts() {
  const { state } = useStore();
  const [filter, setFilter] = useState<'All' | AccountType>('All');
  const [q, setQ] = useState('');
  const accounts = useMemo(() => chartOfAccounts(state, today()), [state]);
  const shown = accounts.filter((a) => (filter === 'All' || a.type === filter) && (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.code.includes(q)));
  const year = today().slice(0, 4);
  const [full, setFull] = useState(false);
  const sum = (types: AccountType[]) => accounts.filter((a) => types.includes(a.type)).reduce((t, a) => t + a.balance, 0);
  const own = sum(['Asset']), owe = sum(['Liability']);
  const BOXES: { key: string; title: string; say: string; types: AccountType[]; value: number; tone?: string }[] = [
    { key: 'own', title: 'What you own', say: 'Cash, bank, stock and utang people will pay you.', types: ['Asset'], value: own },
    { key: 'owe', title: 'What you owe', say: 'Bills, loans and anything you still have to pay.', types: ['Liability'], value: owe },
    { key: 'yours', title: 'Truly yours', say: 'What you own minus what you owe.', types: [], value: own - owe, tone: own - owe >= 0 ? 'good' : 'bad' },
    { key: 'earned', title: `Money earned in ${year}`, say: 'All your sales and other income this year.', types: ['Income'], value: sum(['Income']) },
    { key: 'spent', title: `Money spent in ${year}`, say: 'What your goods cost plus running costs like rent and power.', types: ['Cost of sales', 'Expense'], value: sum(['Cost of sales', 'Expense']) },
  ];

  return (
    <div className="grid">
      <BooksCheckCard />
      <Card title="Your money in 5 boxes" className="span-2">
        <p className="muted">Centimo sorts every sale, expense, bill and utang for you. You don’t need to type anything here.</p>
        <div className="coa-simple">
          {BOXES.map((b) => {
            const parts = accounts.filter((a) => b.types.includes(a.type) && Math.abs(a.balance) >= 0.005).sort((x, y) => Math.abs(y.balance) - Math.abs(x.balance));
            return (
              <div key={b.key} className={`coa-box coa-${b.key}`}>
                <span className="coa-box-title">{b.title}</span>
                <b className={`coa-box-val ${b.tone ?? ''}`}>{php2(b.value)}</b>
                <small className="muted">{b.say}</small>
                {parts.length > 0 && (
                  <ul>
                    {parts.slice(0, 4).map((a) => <li key={a.code + a.name}>{LINK[a.name] ? <a href={LINK[a.name]}>{a.name}</a> : <span>{a.name}</span>}<span>{php2(a.balance)}</span></li>)}
                    {parts.length > 4 && <li className="muted">+ {parts.length - 4} more</li>}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <button className="btn ghost sm" onClick={() => setFull((x) => !x)} aria-expanded={full}>{full ? 'Hide the full list' : 'Show all accounts (for accountants)'}</button>
      </Card>
      {full && <Card title="Chart of accounts" className="span-2" action={
        <button className="btn ghost sm" onClick={() => download(`chart-of-accounts-${today()}.csv`, toCSV(accounts.map((a) => ({ Code: a.code, Account: a.name, Type: a.type, Detail: a.detail, Balance: a.balance.toFixed(2) }))))}><Download size={14} /> Export</button>
      }>
        <p className="muted">This is the list of “boxes” your money is sorted into. Centimo fills them in for you every time you record a sale, an expense, a bill, an utang or stock. You don’t need to type here. Income and expense boxes count {year} so far.</p>
        <div className="row coa-filter">
          <input aria-label="Filter accounts" placeholder="Filter by name or code" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips scroll">
            {(['All', ...TYPES] as const).map((t) => <button key={t} className={`chip ${filter === t ? 'on' : ''}`} onClick={() => setFilter(t)}>{t === 'All' ? 'All' : PLAIN[t]}</button>)}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Account</th><th>Type</th><th>Detail</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {TYPES.flatMap((type) => {
                const rows = shown.filter((a) => a.type === type);
                if (!rows.length) return [];
                const total = rows.reduce((a, r) => a + r.balance, 0);
                return [
                  ...rows.map((a) => (
                    <tr key={a.code + a.name}>
                      <td className="muted">{a.code}</td>
                      <td>{LINK[a.name] ? <a href={LINK[a.name]}><b>{a.name}</b></a> : <b>{a.name}</b>}</td>
                      <td>{PLAIN[a.type]}<span className="type-plain">{a.type}</span></td>
                      <td className="muted">{a.detail}</td>
                      <td className="num nowrap">{php2(a.balance)}</td>
                    </tr>
                  )),
                  <tr key={`${type}-total`} className="coa-total"><td /><td colSpan={3}>Total {PLAIN[type].toLowerCase()} <span className="muted">({PLURAL[type]})</span></td><td className="num nowrap"><b>{php2(total)}</b></td></tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
      </Card>}
    </div>
  );
}
