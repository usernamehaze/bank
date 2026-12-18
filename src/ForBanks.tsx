import { ArrowRight, BadgeCheck, Briefcase, Check, LayoutDashboard, Lock, Moon, SearchCheck, ShieldAlert, Store, Sun } from 'lucide-react';
import { useTheme } from './lib/device';

/**
 * The website for lenders (cooperatives, rural banks, MFIs), separate from the store owners' site.
 * Two staff dashboards — the loan officer's desk and the bank dashboard — and the record check.
 */
export default function ForBanks() {
  const [theme, toggleTheme] = useTheme();
  return (
    <div className="site for-banks">
      <header className="site-nav">
        <a href="#/for-banks" className="site-brand"><img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={36} height={36} /> Centimo <small className="site-sub">for lenders</small></a>
        <nav>
          <a href="#/" className="nav-login"><Store size={15} style={{ verticalAlign: -2 }} /> For store owners</a>
          <a href="#/bank/login" className="btn">Staff sign in</a>
        </nav>
        <div className="site-nav-actions">
          <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
        </div>
      </header>

      <section className="hero fb-hero">
        <div>
          <span className="eyebrow">For cooperatives, rural banks & MFIs</span>
          <h1>Lend to the businesses others can’t see — and know which numbers are real.</h1>
          <p>Most micro-businesses have no credit bureau record. Centimo turns their daily records into an explainable score, and checks how much of it is proven before you lend.</p>
          <div className="hero-cta">
            <a href="#/bank/login" className="btn lg">Try the staff demo <ArrowRight size={18} /></a>
            <a href="#/bank/reports" className="btn lg ghost">Open a shared report</a>
          </div>
          <p className="muted small">Demo sign-ins (PIN 4826): <b>officer@centimo.app</b> for the loan officer’s desk, <b>manager@centimo.app</b> for the bank dashboard.</p>
        </div>
      </section>

      <section className="section">
        <span className="eyebrow">Two dashboards, one loan book</span>
        <h2>Each person sees their own work</h2>
        <div className="fb-cards">
          <article className="fb-card">
            <Briefcase size={22} />
            <h3>Loan officers: My desk</h3>
            <p>Today’s work, not the whole bank.</p>
            <ul className="checks-list">
              <li><Check size={16} /> Applications to decide, longest waiting first</li>
              <li><Check size={16} /> Records to double-check before approving</li>
              <li><Check size={16} /> Who to collect from this week, who to call today</li>
              <li><Check size={16} /> Early warnings on their own borrowers</li>
            </ul>
          </article>
          <article className="fb-card">
            <LayoutDashboard size={22} />
            <h3>Managers: Bank dashboard</h3>
            <p>The whole loan book and the team.</p>
            <ul className="checks-list">
              <li><Check size={16} /> Outstanding, collected, PAR 30 and aging</li>
              <li><Check size={16} /> How much of the book rests on proven records</li>
              <li><Check size={16} /> Each officer’s queue, late loans and padded applications</li>
              <li><Check size={16} /> Export the loan book</li>
            </ul>
          </article>
        </div>
      </section>

      <section className="section section-tint" id="record-check">
        <div className="split">
          <div>
            <span className="eyebrow">Record check</span>
            <h2>Can you trust what the owner typed?</h2>
            <p>An owner could pad their records before applying. Every application shows, in plain words, how much of the sales is proven and what looks made up — and what to ask for.</p>
            <ul className="checks-list">
              <li><BadgeCheck size={18} /> <span><b>Proven by statements:</b> sales matched to their GCash, Maya or bank statement, and sales rung up at the till as they happened.</span></li>
              <li><SearchCheck size={18} /> <span><b>Signs of padding:</b> a jump in sales just before applying, “paid by GCash” sales missing from the statement, more sales than the stock bought, round typed amounts, the same daily total copied.</span></li>
              <li><ShieldAlert size={18} /> <span><b>Sales you can count on:</b> the proven part plus some of the rest — so affordability is judged on real money.</span></li>
            </ul>
            <p className="muted small">A low result means “verify first”, never an automatic decline. Your officers decide.</p>
          </div>
          <div className="lender-card fb-sample" aria-label="Example record check">
            <div className="row-between"><b>Garcia Hardware (demo)</b><span className="trust-badge trust-doubtful"><ShieldAlert size={13} /> Numbers look padded</span></div>
            <div className="rc-bar"><i className="proven" style={{ width: '9%' }} /><i className="typed" style={{ width: '43%' }} /><i className="doubt" style={{ width: '48%' }} /></div>
            <ul className="rc-legend"><li><i className="proven" /> Proven</li><li><i className="typed" /> Typed by owner</li><li><i className="doubt" /> Looks padded</li></ul>
            <ol className="rc-flags">
              <li className="high"><b>Red flag · “Paid by GCash” sales that never arrived</b><p>1.9× more e-wallet sales recorded than reached their GCash.</p></li>
              <li className="high"><b>Red flag · Sales jumped right before applying</b><p>+85% in the month before the application.</p></li>
            </ol>
          </div>
        </div>
      </section>

      <section className="section">
        <span className="eyebrow">How it works</span>
        <h2>From a member’s phone to your decision</h2>
        <ol className="fb-steps">
          <li><b>The member shares a report.</b> They choose what you see and for how long, and send you a link.</li>
          <li><b>You open it in Centimo.</b> Score, statements, filing history — and the record check.</li>
          <li><b>Check what’s flagged.</b> Each flag says what to ask for: statements, supplier receipts, a buyer’s order.</li>
          <li><b>Decide.</b> Approve, decline or disburse. Repayments, reminders and early warnings follow the loan.</li>
        </ol>
      </section>

      <section className="section section-tint">
        <div className="split">
          <div>
            <span className="eyebrow">Privacy & safety</span>
            <h2>Built for staff on shared counters</h2>
            <ul className="checks-list">
              <li><Lock size={18} /> Staff PIN, asked again before approving, exporting or opening settings</li>
              <li><Lock size={18} /> Members’ records are shown only with their consent, until it expires</li>
              <li><Lock size={18} /> Only the last 4 digits of IDs and accounts are ever kept</li>
              <li><Lock size={18} /> Encrypted backups you can save to your own drive</li>
            </ul>
          </div>
          <div className="fb-cta">
            <h3>See it with demo data</h3>
            <p className="muted">A fictional rural bank with 22 Iloilo businesses. Nothing is sent anywhere.</p>
            <a href="#/bank/login" className="btn lg block">Open the staff demo <ArrowRight size={18} /></a>
          </div>
        </div>
      </section>

      <footer className="site-foot">
        <div className="site-brand"><img src="icons/icon.svg" alt="" width={28} height={28} /> Centimo for lenders</div>
        <p><a href="#/">Run a store? Centimo for store owners →</a></p>
        <p className="muted">Demo institutions are fictional. Scores and record checks support decisions; they do not make them. © {new Date().getFullYear()} Centimo · Made in Iloilo City</p>
      </footer>
    </div>
  );
}
