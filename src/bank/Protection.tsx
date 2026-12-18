import { useState } from 'react';
import { Megaphone, ShieldCheck, Users } from 'lucide-react';
import { useBank } from '../lib/bankStore';
import { useStore } from '../lib/store';
import { memberProtection } from '../lib/bank';
import { today, uid } from '../lib/format';
import { Empty, Stat } from '../components/ui';
import { RiskBadge } from './parts';
import { BorrowerDrawer } from './Borrowers';

const TEMPLATES = [
  { id: 'otp', title: 'We never ask for your OTP', en: 'Reminder from {inst}: we will NEVER call, text or message you to ask for your OTP, PIN or password. If someone does, hang up and call our branch.', hil: 'Pahanumdom halin sa {inst}: INDI gid kami magtawag, mag-text ukon mag-message para magpangayo sang imo OTP, PIN ukon password. Kon may mangayo, i-hang up kag tawgi ang amon branch.', tl: 'Paalala mula sa {inst}: HINDI kami kailanman tatawag, magte-text o magme-message para hingin ang iyong OTP, PIN o password. Kung may humingi, ibaba ang tawag at tawagan ang aming branch.' },
  { id: 'links', title: 'Fake payment links', en: '{inst} does not send payment links by text. Pay only at our branch or through the app you already use. Report any link that claims to be from us.', hil: 'Ang {inst} wala nagapadala sang payment link paagi sa text. Magbayad lang sa amon branch ukon sa app nga ginagamit mo na. I-report ang bisan ano nga link nga nagasiling nga halin sa amon.', tl: 'Ang {inst} ay hindi nagpapadala ng payment link sa text. Magbayad lamang sa aming branch o sa app na gamit mo na. I-report ang anumang link na nagsasabing galing sa amin.' },
  { id: 'family', title: '“Family emergency” calls', en: 'Scammers pretend to be relatives in trouble and ask for money fast. Call the family member back on their usual number before sending anything. – {inst}', hil: 'Ang mga scammer nagapanggap nga paryente nga may problema kag nagapangayo sang kwarta dayon. Tawgi anay ang imo paryente sa ila naandan nga numero antes magpadala. – {inst}', tl: 'Nagpapanggap ang mga scammer na kamag-anak na nasa problema at humihingi agad ng pera. Tawagan muna ang kamag-anak sa kanilang karaniwang numero bago magpadala. – {inst}' },
];
type Lang = 'en' | 'hil' | 'tl';

export default function Protection() {
  const { bank, setBank, borrowers } = useBank();
  const { flash } = useStore();
  const mp = memberProtection(borrowers);
  const [tpl, setTpl] = useState(TEMPLATES[0].id);
  const [lang, setLang] = useState<Lang>('hil');
  const [open, setOpen] = useState<string | null>(null);
  const tp = TEMPLATES.find((x) => x.id === tpl)!;
  const [text, setText] = useState(tp[lang].replace('{inst}', bank.institution));
  const pick = (id: string, l: Lang) => { const x = TEMPLATES.find((y) => y.id === id)!; setTpl(id); setLang(l); setText(x[l].replace('{inst}', bank.institution)); };
  const maxType = Math.max(1, ...mp.types.map((t) => t.count));
  const atRisk = borrowers.filter((b) => b.scamIncidents > 0).sort((a, b) => b.scamIncidents - a.scamIncidents);
  const send = () => {
    setBank((s) => ({ ...s, advisories: [{ id: uid(), date: today(), title: tp.title, text, lang, reach: borrowers.length }, ...s.advisories] }));
    flash('Advisory queued', `To ${borrowers.length} members`);
  };

  return (
    <div className="grid">
      <div className="stats span-2">
        <Stat label="Members" value={mp.members} sub="with loans or applications" />
        <Stat label="Targeted this month" value={mp.targeted} sub={`${Math.round((mp.targeted / Math.max(1, mp.members)) * 100)}% of members`} tone={mp.targeted ? 'warn' : 'good'} />
        <Stat label="Scam attempts caught" value={mp.blocked} sub="on members’ phones" tone="good" />
        <Stat label="Advisories sent" value={bank.advisories.length} />
      </div>
      <section className="card">
        <h3>What scams members face</h3>
        <ul className="aging">
          {mp.types.map((t, i) => <li key={t.type}><span>{t.type}</span><span className="aging-bar"><i className="ag-scam" style={{ width: `${(t.count / maxType) * 100}%`, animationDelay: `${i * 60}ms` }} /></span><b>{t.count}</b></li>)}
        </ul>
        <p className="fine">Counts of scam texts and links members checked in Centimo and it flagged. Centimo can't block texts; members check the ones they get. Members choose whether to share this with you.</p>
      </section>
      <section className="card">
        <h3><Users size={17} /> Members to check on</h3>
        {atRisk.length === 0 ? <Empty>No member was targeted this month.</Empty> : (
          <ul className="queue-mini">
            {atRisk.slice(0, 6).map((b) => <li key={b.id}><button onClick={() => setOpen(b.id)}><span><b>{b.business}</b><small className="muted">{b.name} · {b.scamIncidents} attempt{b.scamIncidents > 1 ? 's' : ''}</small></span><RiskBadge score={b.score} /></button></li>)}
          </ul>
        )}
      </section>
      <section className="card span-2 advisory">
        <h3><Megaphone size={17} /> Send a scam advisory</h3>
        <div className="chips scroll">{TEMPLATES.map((x) => <button key={x.id} className={`chip ${tpl === x.id ? 'on' : ''}`} onClick={() => pick(x.id, lang)}>{x.title}</button>)}</div>
        <div className="seg">{([['hil', 'Hiligaynon'], ['tl', 'Tagalog'], ['en', 'English']] as const).map(([id, l]) => <button key={id} className={lang === id ? 'on' : ''} onClick={() => pick(tpl, id)}>{l}</button>)}</div>
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} aria-label="Advisory text" />
        <div className="row-between wrap gap"><small className="muted">Shows in every member’s Centimo app and goes out by SMS. No links, ever.</small><button className="btn" onClick={send} disabled={!text.trim()}><ShieldCheck size={16} /> Send to {borrowers.length} members</button></div>
        {bank.advisories.length > 0 && (
          <ul className="advisory-log">
            {bank.advisories.slice(0, 5).map((a) => <li key={a.id}><b>{a.title}</b><small className="muted">{a.date} · {a.lang.toUpperCase()} · {a.reach} members</small></li>)}
          </ul>
        )}
        <p className="fine">Demo: advisories are saved in this browser. No messages are actually sent.</p>
      </section>
      {open && <BorrowerDrawer id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
