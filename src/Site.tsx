import { useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Building2, FileCheck2, Check, FileBarChart, Receipt, ShoppingCart, Users, CloudLightning, Download, KeyRound, Landmark, Languages, Link2, Lock, Menu, MessageSquareWarning,
  Moon, Plane, Send, ShieldCheck, Smartphone, Sun, TrendingUp, WifiOff, X, Flag, CheckCircle2, Bell } from 'lucide-react';
import { analyzeMessage } from './lib/scamDetector';
import { useInstall, useTheme } from './lib/device';
import { Badge, riskColor } from './components/ui';
import { InstallHelp } from './components/InstallHelp';

const FEATURES = [
  { icon: ShoppingCart, title: 'Sell & track stock', text: 'A tap-to-sell point of sale with cash, e-wallet and utang. Stock updates itself and warns you when items are “ubos na”.' },
  { icon: Users, title: 'Invoices & utang list', text: 'Know who owes you and how late. Send polite reminders in Hiligaynon, Tagalog or English, plus a pay link with your GCash details.' },
  { icon: BookOpen, title: 'Bookkeeping + receipt scanning', text: 'Snap a receipt and it reads the store, total and VAT for you. Or type “gastos 800 transport”.' },
  { icon: Receipt, title: 'Tax helper, at home and abroad', text: 'Full BIR support in the Philippines (1701Q, 2551Q, 2550Q, the 8% option, 2307 credits), plus VAT/GST and income tax estimates for Singapore, Australia, the UK, New Zealand, Canada or any country you set up.' },
  { icon: Landmark, title: 'Full accounting, made simple', text: 'Bank and e-wallet transactions with smart rules, supplier bills, recurring rent and utilities, and a chart of accounts that fills itself in. Everything a full accounting suite does, in plain words.' },
  { icon: FileBarChart, title: 'Bank-ready financial statements', text: 'Profit & loss, balance sheet and cash flow, printable as PDF for your loan application.' },
  { icon: FileCheck2, title: 'Filing Center', text: 'Your tax returns are prepared for you when each period ends. Follow the step-by-step file-and-pay guide, keep the proof, and get warned before deadlines and when your books change after filing.' },
  { icon: Building2, title: 'Share with your bank, on your terms', text: 'Choose exactly what a lender sees and for how long. They get a verified report with your score, statements, filing history and early-warning signals.' },
  { icon: TrendingUp, title: 'Credit score without a credit history', text: 'A 300–850 score built from your own sales, digital payments and bills — with every point explained.' },
  { icon: Landmark, title: 'Loans, start to finish', text: 'Apply from your phone. Lenders review, approve and track repayments in one dashboard.' },
  { icon: Plane, title: 'OFW remittance planner', text: 'Split every padala into needs, savings, emergency and puhunan. Track goals like tuition and roof repairs.' },
  { icon: CloudLightning, title: 'Typhoon-ready fund', text: 'An emergency fund sized from your real expenses, a readiness checklist and microinsurance claims.' },
  { icon: ShieldCheck, title: 'Scam & attack protection', text: 'Catches phishing texts, fake links, risky transfers and account takeover attempts before you lose money.' },
];

const SECURITY = [
  { icon: MessageSquareWarning, title: 'Scam message scanner', text: 'OTP phishing, fake raffles, task scams, “Ma, bago kong number” — in English, Tagalog and Hiligaynon.' },
  { icon: Link2, title: 'Phishing link checker', text: 'Spots look-alike bank sites, shortened links and raw IP addresses. Links are never opened.' },
  { icon: Send, title: 'Transfer guard', text: 'Holds transfers that would drain your account, go to strangers, or come right after a password change.' },
  { icon: KeyRound, title: 'Login & attack monitor', text: 'Detects brute-force attacks, new devices and impossible travel — then locks the door.' },
];

const SAMPLES = [
  'GCash: Your account will be SUSPENDED in 24 hours. Verify now at gcash-verify-ph.top/login and enter your OTP.',
  'Ma, bago kong number to. Naaksidente ako, padala ka 5k ngayon din pls.',
  'Congrats! Nanalo ka ng P50,000 sa raffle. Magpadala ng P500 processing fee para ma-claim.',
  'Inday, ready na ang 3 bilao sang pancit sa 4pm. Salamat!',
];

const FAQ = [
  { q: 'Is my data safe?', a: 'In this version, everything stays on your own phone or computer — nothing is uploaded. Scam checks run on your device, so your messages are never sent anywhere.' },
  { q: 'Does it work without internet?', a: 'Yes. Once installed, Centimo works offline: you can log sales and scan messages even with weak signal.' },
  { q: 'How is the credit score computed?', a: 'From seven factors you can see and improve: record history, sales consistency, profit, sales trend, digital payments, bills paid on time and existing debt.' },
  { q: 'Is this a bank?', a: 'No. Centimo is a tool that helps businesses get loan-ready and helps cooperatives and rural banks review applications faster.' },
  { q: 'What should I do if I already sent money to a scammer?', a: 'Call your bank or e-wallet’s official hotline right away to try to freeze the transfer, then report to the CICC hotline 1326.' },
];

export default function Site() {
  const [theme, toggleTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const [msg, setMsg] = useState(SAMPLES[0]);
  const [showInstall, setShowInstall] = useState(false);
  const { mode, install } = useInstall();
  const res = useMemo(() => (msg.trim() ? analyzeMessage(msg) : null), [msg]);

  const onInstall = async () => {
    if (mode === 'prompt') await install();
    else setShowInstall(true);
  };

  return (
    <div className="site">
      <header className="site-nav">
        <a href="#/" className="site-brand"><img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={36} height={36} /> Centimo</a>
        <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
          <a href="#features" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }); }}>Features</a>
          <a href="#security" onClick={(e) => { e.preventDefault(); document.getElementById('security')?.scrollIntoView({ behavior: 'smooth' }); }}>Security</a>
          <a href="#lenders" onClick={(e) => { e.preventDefault(); document.getElementById('lenders')?.scrollIntoView({ behavior: 'smooth' }); }}>For lenders</a>
          <a href="#faq" onClick={(e) => { e.preventDefault(); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }); }}>FAQ</a>
          <a href="#/dashboard" className="btn">Open the app</a>
        </nav>
        <div className="site-nav-actions">
          <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="icon-btn menu-btn" onClick={() => setMenu((m) => !m)} aria-label="Menu">{menu ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Built in Iloilo for Filipino small businesses</span>
          <h1>Every centimo counts.<br /><span>Guard every one.</span></h1>
          <p>Centimo keeps your books, builds your credit score, gets you loan-ready — and stops scammers before they reach your money.</p>
          <div className="hero-cta">
            <a href="#/dashboard" className="btn lg">Try the live demo <ArrowRight size={18} /></a>
            <button className="btn lg ghost" onClick={onInstall} disabled={mode === 'installed'}>
              <Download size={18} /> {mode === 'installed' ? 'App installed' : 'Install the app'}
            </button>
          </div>
          <ul className="hero-points">
            <li><Languages size={16} /> English, Tagalog & Hiligaynon</li>
            <li><WifiOff size={16} /> Works offline</li>
            <li><Lock size={16} /> Data stays on your device</li>
          </ul>
        </div>
        <PhoneMockup />
      </section>

      <section id="features" className="section">
        <div className="section-head">
          <span className="eyebrow">Everything in one app</span>
          <h2>From sari-sari store to loan approval</h2>
          <p>Everything a small Filipino business needs, working together, so your daily records become your path to capital.</p>
        </div>
        <div className="feature-grid">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <article key={title} className="feature">
              <span className="feature-icon"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="security" className="section section-dark">
        <div className="section-head">
          <span className="eyebrow">Bantay — scam & cyber-attack protection</span>
          <h2>Try it now: is this message a scam?</h2>
          <p>Paste any text or pick a sample. The check runs right here in your browser.</p>
        </div>
        <div className="demo">
          <div className="demo-input">
            <textarea rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Paste a suspicious text message…" aria-label="Message to check" />
            <div className="chips">
              {SAMPLES.map((s, i) => (
                <button key={s} className="chip" onClick={() => setMsg(s)}>{['E-wallet phishing', 'Family emergency', 'Fake raffle', 'Normal message'][i]}</button>
              ))}
            </div>
          </div>
          <div className={`demo-result risk-${res?.level ?? 'safe'}`}>
            {!res ? <p className="muted">Type a message to check it.</p> : (
              <>
                <div className="demo-score">
                  <div className="ring" style={{ ['--p' as string]: res.score, ['--c' as string]: riskColor(res.level) }}><b>{res.score}</b><small>risk</small></div>
                  <div>
                    <Badge kind={res.level} />
                    <h3>{res.level === 'safe' ? 'Looks safe' : res.category}</h3>
                  </div>
                </div>
                <ul className="flags">
                  {res.findings.slice(0, 4).map((f) => <li key={f.label}><Flag size={14} className="ico" aria-hidden /> {f.label}</li>)}
                  {res.findings.length === 0 && <li><CheckCircle2 size={14} className="ico" aria-hidden /> No scam patterns found</li>}
                </ul>
                <p className="demo-advice">{res.advice[0]}</p>
              </>
            )}
          </div>
        </div>
        <div className="feature-grid four">
          {SECURITY.map(({ icon: Icon, title, text }) => (
            <article key={title} className="feature">
              <span className="feature-icon"><Icon size={22} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">How it works</span>
          <h2>Three steps to loan-ready</h2>
        </div>
        <ol className="steps-row">
          <li><b>1</b><h3>Log your sales daily</h3><p>Takes seconds. Cash, e-wallet or bank — it all counts.</p></li>
          <li><b>2</b><h3>Watch your score grow</h3><p>See exactly what lenders look at, and how to improve it.</p></li>
          <li><b>3</b><h3>Apply with confidence</h3><p>Know how much you can comfortably borrow before you apply.</p></li>
        </ol>
      </section>

      <section id="lenders" className="section section-tint">
        <div className="split">
          <div>
            <span className="eyebrow">For cooperatives & rural banks</span>
            <h2>Lend to the businesses others can’t see</h2>
            <p>Most micro-businesses have no credit bureau record. Centimo turns their daily records into an explainable score you can act on.</p>
            <ul className="checks-list">
              <li><Check size={18} /> Digital applications with document checklists</li>
              <li><Check size={18} /> Explainable risk score on every application</li>
              <li><Check size={18} /> Approval pipeline, amortization and repayment tracking</li>
              <li><Check size={18} /> Members protected from scams that cause defaults</li>
            </ul>
            <a href="#/loans" className="btn lg">See the loan officer view <ArrowRight size={18} /></a>
          </div>
          <div className="lender-card">
            <div className="row-between"><b>L-1003 · Gonzaga Bakeshop</b><Badge kind="warning">Medium risk</Badge></div>
            <p className="muted">₱120,000 · 24 months · New oven</p>
            <div className="mini-steps"><span className="done">Submitted</span><span className="done">Review</span><span>Approved</span><span>Disbursed</span></div>
            <div className="lender-score"><span>Credit score</span><b>611</b></div>
            <div className="progress"><div className="progress-bar warn" style={{ width: '56%' }} /></div>
            <p className="note warn">Missing: Barangay permit, Proof of address</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="split">
          <div>
            <span className="eyebrow">Website, web app & mobile app</span>
            <h2>One app on every screen</h2>
            <p>Use it in any browser, or install it on your phone’s home screen. It opens like a normal app, works offline, and sends alerts for critical threats.</p>
            <div className="hero-cta">
              <button className="btn lg" onClick={onInstall} disabled={mode === 'installed'}><Smartphone size={18} /> {mode === 'installed' ? 'Installed' : 'Install on your phone'}</button>
              <a href="#/dashboard" className="btn lg ghost">Open in browser</a>
            </div>
          </div>
          <ul className="platforms">
            <li><Smartphone /> <div><b>Android & iPhone</b><small>Install from the browser — no app store needed</small></div></li>
            <li><WifiOff /> <div><b>Offline-ready</b><small>Keeps working with weak or no signal</small></div></li>
            <li><ShieldCheck /> <div><b>Private by design</b><small>Your records stay on your device</small></div></li>
          </ul>
        </div>
      </section>

      <section id="faq" className="section">
        <div className="section-head"><span className="eyebrow">FAQ</span><h2>Questions, answered</h2></div>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <h2>Start making every centimo count</h2>
        <p>Free to try. No sign-up needed for the demo.</p>
        <div className="hero-cta">
          <a href="#/setup" className="btn lg light">Set up my business <ArrowRight size={18} /></a>
          <a href="#/dashboard" className="btn lg ghost">Explore the demo</a>
        </div>
      </section>

      <footer className="site-foot">
        <div className="site-brand"><img src="icons/icon.svg" alt="" width={28} height={28} /> Centimo</div>
        <p>Scam or cybercrime? Call the CICC hotline <b>1326</b>. Emergencies: <b>911</b>.</p>
        <p className="muted">Estimates are for guidance only and are not financial, tax or legal advice. © {new Date().getFullYear()} Centimo · Made in Iloilo City</p>
      </footer>

      {showInstall && <InstallHelp onClose={() => setShowInstall(false)} />}
    </div>
  );
}

function PhoneMockup() {
  return (
    <div className="phone" aria-hidden>
      <div className="phone-notch" />
      <div className="phone-screen">
        <div className="ph-top"><span>Good morning, Rosa</span><span className="ph-bell"><Bell size={14} /><i>1</i></span></div>
        <div className="ph-card ph-balance">
          <small>Net profit this month</small>
          <b>₱16,050</b>
          <span>▲ 8% vs last month</span>
        </div>
        <div className="ph-alert">
          <ShieldCheck size={18} />
          <div><b>Scam text blocked</b><small>“Your GCash will be suspended…” asked for your OTP.</small></div>
        </div>
        <div className="ph-row">
          <div className="ph-card"><small>Credit score</small><b>743</b><span className="good">Good</span></div>
          <div className="ph-card"><small>Loan-ready</small><b>₱44k</b><span>12 months</span></div>
        </div>
        <div className="ph-card">
          <small>Tuition — Mika</small>
          <div className="progress"><div className="progress-bar" style={{ width: '60%' }} /></div>
        </div>
        <div className="ph-tabs"><span className="on">●</span><span>●</span><span>●</span><span>●</span></div>
      </div>
    </div>
  );
}
