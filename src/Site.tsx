import { useMemo, useState } from 'react';
import {
  ArrowRight, BookOpen, Building2, FileCheck2, Check, FileBarChart, Receipt, ShoppingCart, Users, CloudLightning, Download, KeyRound, Landmark, Languages, Link2, Lock, Menu, MessageSquareWarning,
  Moon, Plane, Send, ShieldCheck, Smartphone, Sun, TrendingUp, WifiOff, X, Flag, CheckCircle2, Bell, Trophy, FileSpreadsheet, Printer, MessageCircle, Fingerprint, BadgeCheck, CreditCard, UserPlus, Store, Sparkles } from 'lucide-react';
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

const STEPS = [
  { icon: UserPlus, title: 'Create your account', text: 'Your name, mobile number and a PIN. Takes a minute.' },
  { icon: Store, title: 'Tell us about your business', text: 'Industry, business type and country. Your books and tax calendar set themselves up.' },
  { icon: BadgeCheck, title: 'Verify and link', text: 'Check your ID and link a bank, debit card or e-wallet, by name and last 4 digits only.' },
  { icon: TrendingUp, title: 'Run your day, grow your score', text: 'Log sales, pay bills, stay within budget. Your credit score and loan readiness grow with you.' },
];

const TRUST = [
  { icon: Fingerprint, title: 'PIN lock', text: 'The app locks with your PIN. Only a salted, scrambled copy is kept, never the PIN itself.' },
  { icon: CreditCard, title: 'No full card numbers', text: 'Linked accounts are saved by name and last 4 digits. Centimo never asks for an OTP, PIN or password.' },
  { icon: Lock, title: 'Stays on your device', text: 'In this version nothing is uploaded. Scam checks run on your phone.' },
  { icon: Building2, title: 'You decide what lenders see', text: 'Share a report for a set number of days, and take it back any time.' },
];

const RESULTS = [
  { value: '4', label: 'lines of defence', sub: 'messages, links, transfers and logins' },
  { value: '7', label: 'credit-score factors', sub: 'each one explained, each one improvable' },
  { value: '7', label: 'tax setups', sub: 'Philippines (BIR) plus 6 other countries' },
  { value: '3', label: 'languages', sub: 'English, Tagalog and Hiligaynon' },
  { value: '0', label: 'bytes uploaded', sub: 'your records stay on your device' },
];

const INTEGRATIONS = [
  { icon: FileSpreadsheet, title: 'Bank & e-wallet statements', text: 'Import the CSV from any bank or e-wallet. Rules sort transactions for you.' },
  { icon: Printer, title: 'PDF & print', text: 'Statements, invoices and tax forms ready to print or attach.' },
  { icon: MessageCircle, title: 'SMS & chat reminders', text: 'Send utang reminders through your own SMS or chat app, in three languages.' },
  { icon: FileCheck2, title: 'Tax forms', text: 'BIR returns prepared for you, plus VAT/GST worksheets for other countries.' },
  { icon: Building2, title: 'Lender reports', text: 'A secure link a cooperative or rural bank can open, no account needed.' },
  { icon: Smartphone, title: 'Phone & desktop', text: 'Install on Android, iPhone or a computer from the browser.' },
];

const PLANS = [
  { name: 'Free', price: '₱0', per: 'during the pilot', tag: 'Available now', points: ['Sell, stock, invoices & utang', 'Bookkeeping & receipt scanning', 'Tax helper & Filing Center', 'Scam & attack protection', 'Budgets & spending insights'], cta: 'Start free', href: '#/signup', featured: true },
  { name: 'Negosyo Plus', price: 'Planned', per: 'for growing businesses', tag: 'Coming later', points: ['Everything in Free', 'Several users and roles', 'Cloud backup across devices', 'Payroll helper', 'Priority help'], cta: 'Try the demo', href: '#/dashboard' },
  { name: 'For lenders', price: 'Planned', per: 'cooperatives & rural banks', tag: 'Pilot partners', points: ['Lender portal & shared reports', 'Explainable risk scores', 'Loan pipeline & repayments', 'Member scam protection'], cta: 'Open the bank workspace', href: '#/bank' },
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
          <a href="#lenders" onClick={(e) => { e.preventDefault(); document.getElementById('lenders')?.scrollIntoView({ behavior: 'smooth' }); }}>For banks</a>
          <a href="#how" onClick={(e) => { e.preventDefault(); document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' }); }}>How it works</a>
          <a href="#pricing" onClick={(e) => { e.preventDefault(); document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }); }}>Pricing</a>
          <a href="#faq" onClick={(e) => { e.preventDefault(); document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }); }}>FAQ</a>
          <a href="#/login" className="nav-login">Log in</a>
          <a href="#/signup" className="btn">Get started</a>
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

      <section className="proof" aria-label="Recognition">
        <div className="proof-award"><Trophy size={22} /><span><b>3rd place</b><small>Inter-university hackathon, Iloilo City</small></span></div>
        <ul>
          <li><Languages size={16} /> 3 local languages</li>
          <li><WifiOff size={16} /> Works offline</li>
          <li><ShieldCheck size={16} /> Scam protection built in</li>
          <li><Sparkles size={16} /> Built by students in Iloilo</li>
        </ul>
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
        <div className="trust">
          <h3>Your account is protected too</h3>
          <div className="trust-grid">
            {TRUST.map(({ icon: Icon, title, text }) => <div key={title}><Icon size={20} /><b>{title}</b><p>{text}</p></div>)}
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

      <section id="how" className="section">
        <div className="section-head">
          <span className="eyebrow">How it works</span>
          <h2>Four steps from sign-up to loan-ready</h2>
        </div>
        <ol className="steps-row four">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title}><b>{i + 1}</b><Icon size={22} className="step-icon" /><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
        <div className="hero-cta center"><a href="#/signup" className="btn lg">Create my account <ArrowRight size={18} /></a></div>
      </section>

      <section className="section results">
        <div className="section-head">
          <span className="eyebrow">By the numbers</span>
          <h2>What's inside Centimo</h2>
          <p>Product facts, not user statistics. We'll share real results once pilot businesses have used it.</p>
        </div>
        <ul className="results-grid">
          {RESULTS.map((r) => <li key={r.label}><b>{r.value}</b><span>{r.label}</span><small>{r.sub}</small></li>)}
        </ul>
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
            <div className="hero-cta"><a href="#/bank" className="btn lg">Open the bank workspace <ArrowRight size={18} /></a><a href="#/bank/reports" className="btn lg ghost">Open a shared report</a></div>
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

      <section id="integrations" className="section section-tint">
        <div className="section-head">
          <span className="eyebrow">Works with what you already use</span>
          <h2>Integrations</h2>
          <p>Bring in statements from any bank or e-wallet and send out reports in the formats people ask for. No special partnership needed.</p>
        </div>
        <div className="integrations">
          {INTEGRATIONS.map(({ icon: Icon, title, text }) => <article key={title}><span className="feature-icon"><Icon size={20} /></span><div><h3>{title}</h3><p>{text}</p></div></article>)}
        </div>
      </section>

      <section id="pricing" className="section">
        <div className="section-head">
          <span className="eyebrow">Pricing</span>
          <h2>Free while we pilot</h2>
          <p>Everything you see is free today. Paid plans are planned and not final.</p>
        </div>
        <div className="plans">
          {PLANS.map((p) => (
            <article key={p.name} className={`plan ${p.featured ? 'featured' : ''}`}>
              <span className="plan-tag">{p.tag}</span>
              <h3>{p.name}</h3>
              <p className="plan-price"><b>{p.price}</b><small>{p.per}</small></p>
              <ul>{p.points.map((x) => <li key={x}><Check size={16} /> {x}</li>)}</ul>
              <a href={p.href} className={`btn lg block ${p.featured ? '' : 'ghost'}`}>{p.cta}</a>
            </article>
          ))}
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
        <p>Set up in a few minutes, or look around the demo store first. No sign-up needed to explore.</p>
        <div className="hero-cta">
          <a href="#/signup" className="btn lg light">Set up my business <ArrowRight size={18} /></a>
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
