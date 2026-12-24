# Centimo — Every centimo counts

**Business finance and fraud protection for Filipino MSMEs, cooperatives and rural banks.**
Built in Iloilo 🇵🇭

Many sari-sari stores, carinderias and small shops can't get a bank loan because they have no formal credit history. Many of the same owners also get hit by GCash/bank phishing, fake raffles and "Ma, bago kong number" scams. Centimo tackles both problems in one app.

## One codebase, three ways to use it

| | What you get |
|---|---|
| 🌐 **Website** | A public landing page (`#/`) with features, an interactive "is this a scam?" demo, a section for lenders, FAQ and install buttons |
| 💻 **Web app** | The full app (`#/dashboard`), laid out like a full accounting suite: a **+ New** menu for every transaction type, Home, **Bookmarks**, Reports, and expandable **Apps** groups (Accounting, Expenses & Bills, Sales & Get Paid, Tax, Lending, Family & Resilience), a collapsible sidebar, **global search** (press `/`), a **Tasks** panel with a setup checklist and ongoing to-dos, a settings menu, light/dark mode, the security bell and toasts. First-time setup lives at `#/setup` |
| 📱 **Mobile app** | Installable on Android and iPhone home screens (PWA). It works offline, has a native-style bottom tab bar and bottom sheets, supports notched screens, and adds home-screen shortcuts for "Scam check" and "Add entry". It can also be packaged for the Google Play and Apple App Store with Capacitor |

## Modules

| Module | What it does |
|---|---|
| 🏠 **Home** | "Good morning" header with **Create actions**, **Customise** and **Privacy** (hides every amount and blurs charts). A row of **KPI cards**: a gold **Total cash** hero card with its % change and "See details", Profit this month, Owed to you and Budget left, each with a link in its footer. **Business at a glance** widgets: Needs attention, Bank accounts, Profit & loss, Expenses donut, a **Cash flow chart** (Weekly / Monthly switch; hover or tap a period for money in, out and net, and the other bars dim), Sales, Invoices, Bills, Tax filing, Loan readiness, Security, Disaster fund, and a **Recent activity** table (search, filter by sales / expenses / bills / invoices, status Completed / Pending / Overdue) |
| 🏪 **My store** | One place for the shop, at the top of the menu and on the phone's tab bar: **Sell** (the POS), **My products** (prices and stock left), **Utang** (who owes you) and **What I owe** (supplier bills). Each tab shows its count (low stock, money owed to you, bills due) and has its own link (`#/store?tab=utang`). Centi has a short **My store** tutorial, and a **Books check** tutorial on the Chart of accounts (what you own − what you owe, what to fix, counting cash) |
| 🔐 **Sign-up, log in & lock** | A short setup with a progress bar: **Create account** (name, mobile or email, 4–6 digit PIN; weak PINs like 1234 or 1111 are refused) or **Log in**, **Business details**, and **Link a funding source** (bank account, debit card or mobile wallet, saved by name and last 4 digits only; asks for a one-time code first; can be skipped). Adding an ID is done later in Profile, after a code check. Then "Getting everything ready" and **Let's go**. The PIN is stored only as a salted SHA-256 hash. With a PIN set, the app opens on a **lock screen** (keypad or keyboard, shake on a wrong PIN, 30-second wait after 5 tries, "Forgot?" erases this device's data) |
| 👤 **Profile** | Profile card with an ID-verified badge, **Edit profile**, **Linked accounts** (add, remove, make primary), **Security & PIN** (set or change PIN, lock now, verify identity), **Notifications** (scam, bills, tax, budget and stock alerts, plus phone alerts), **Invite friends** (referral code, copy or share) and **Settings** (business setup, theme, reset, **Log out**). Open it from the avatar, the sidebar or More |
| 🐷 **Budgets & Insights** | Monthly budget per expense category with progress bars, alerts at 80% and 100% (also in Tasks), left-to-spend per day, projected month-end spending, **spending insights** in plain words (up or down vs the same days last month, categories that jumped, biggest cost, daily pace) and a this-month vs last-month comparison |
| 🏦 **Bank transactions** | Bank and e-wallet lines **for review**, with a category picked by your **bank rules** ("description contains … → category", money in/out). Add one or add all, exclude personal or duplicate lines, undo, and **import a CSV statement** (amount or debit/credit columns, ISO or MM/DD/YYYY dates) |
| 📚 **Chart of accounts** | The "boxes" your money is sorted into, in plain words: **What you own**, **What you owe**, **Yours after paying debts**, **Money you earned**, **What your goods cost** and **Running costs** (the accounting term is shown underneath). Codes and live balances, filled in from your sales, bills, invoices, stock and loans. Filter and export to CSV |
| ✅ **Books check** | At the top of Bookkeeping and the Chart of accounts, with a banner on Home when something is off. Shows *What you own − What you owe = Yours* and lists what is **missing or doesn't add up**, each with why it matters, **what to do** and a button: cash that doesn't match your count, cash below ₱0, bank or e-wallet payments not yet in the books, days with no sales, possible double entries, amounts far off the usual, future dates, stock below zero, sales with no restock, too much "Other", late utang and late bills. Labelled **Fix this**, **Please check** or **Tip**; "That's right" hides a check you've confirmed. **Fix it for me** makes a safe fix after saying exactly what will change: accept a cash count, start cash at ₱0, add waiting bank lines, delete a double entry, remove an extra zero, fix a wrong-year date, set negative stock to 0, sort "Other" expenses by their notes. **Fix everything I can** lists all the changes first, and every fix can be undone. **Count my cash**: type what's in the drawer and Centimo says if you're short or over and suggests the missing sale or expense, or lets you accept the count. Cash on hand now moves with every cash sale and expense since your last count |
| 🔁 **Recurring transactions** | Templates for rent, utilities, salaries or regular income (weekly, monthly, quarterly, yearly). They post to the books on their date, including any missed while the app was closed. Post now, pause or delete |
| 🚚 **Bills & Suppliers** | Accounts payable: record supplier bills with line items and due dates (from the supplier's payment terms), see unpaid, overdue and due-in-7-days totals, pay in full or in part (which books the expense), and keep a supplier list with what you owe each. Unpaid bills show on the balance sheet |
| 🛒 **Sell (POS)** | Tap-to-sell product grid, cart, cash and change, e-wallet, bank or **utang** (store credit). Every sale updates stock and the books automatically |
| 📦 **Inventory** | Products with cost, price, margin and stock. "Ubos na" low-stock alerts, days-of-stock estimate, best sellers, restocking (recorded as an expense), CSV export |
| 👥 **Invoices & Utang** | Invoices and utang with an aging report (how late each balance is) and a per-customer utang list. Payment recording, link-free reminders in Hiligaynon/Tagalog/English (SMS, copy, share), a shareable pay link with a QR code, your own QR Ph image on invoices, print/PDF |
| 📄 **Financial Reports** | Profit & loss, balance sheet and cash flow statement for any period. Printable / save as PDF with a signature line, for loan applications |
| 🧾 **Tax Helper** | **Philippines (full BIR support):** quarterly estimates for 1701Q (8%, graduated + OSD, or itemized), 2551Q percentage tax and 2550Q VAT, 2307 credits, an 8%-vs-graduated comparison, ₱3M VAT threshold tracker, and a filing deadline calendar. **Other countries:** pick Singapore, Australia, the UK, New Zealand, Canada or "Other". Presets set the VAT/GST rate, filing period and due-date rule (all editable), plus a flat income tax estimate. Amounts switch to the local currency everywhere |
| 🗂️ **Filing Center** | **Auto-prepared tax returns**: when a period ends, returns are prepared from the books (Philippines: 1701Q / 2551Q / 2550Q and the annual 1701 or 1701A; elsewhere: VAT/GST returns per period and an annual income tax estimate), with filing steps for the country's own portal, with a copy button for each figure. A step-by-step eBIRForms guide and payment channels, "mark as filed" (date, reference number, screenshot of the confirmation) and "record payment" (which also books the expense). Overdue and nil-return warnings, an "amended return may be needed" warning if the books change after filing, an on-time filing rate, a printable filing packet and a dashboard card |
| 🤝 **Share with Lender** | **Consent-based data sharing**: the owner picks the lender, the purpose, what to share (score, statements, sales trend, BIR filing history, receivables, inventory, 90-day transactions) and for how long (7, 30 or 90 days). Produces a compressed link and QR code with a SHA-256 fingerprint for out-of-band checking, a preview of exactly what the lender will see, share history and revoke. Customer names are never shared |
| 🏛️ **Lender Portal** | Bank side: open a shared report (or the public `#/lender?d=` page). Shows the score, statements, sales chart, filing history and **early-warning signals** (sales drop, losses, heavy debt, overdue receivables, unfiled returns, stale records), then attaches the report to a loan application in the officer queue. Expired links are refused |
| 📒 **Bookkeeping** | **Receipt reading** cleans up the photo first (crops to the paper, straightens it, removes shadows, darkens faded print), reads it twice if unsure, fixes letters read as digits, and checks the total against the receipt's own maths (subtotal, VATable + VAT, cash − change). A hard-to-read photo gets tips to retake it. **Where this goes**: as you type an entry, it shows exactly which accounts change and by how much (e.g. *+₱350 Cash on hand, +₱350 Store sales*), and every row in the list has a *Goes to* column. **Receipt scanning**: photograph a receipt and it reads the store, date, total, VAT and receipt number on the device (self-hosted OCR, works offline after the first scan). Also quick-add (*"gastos 800 transport"*), monthly summary and CSV export |
| 📈 **Credit Score** | Alternative-data credit score (300–850) built from bookkeeping, digital payments, bills and debt. Every point is explained, with tips to improve it, a suggested loan amount and a printable lender report |
| 🏦 **Loans** | Borrower side: application, document checklist, payment preview with an affordability check. Loan officer side: review pipeline (submitted → review → approved → disbursed), risk badge, amortization schedule, repayment tracking and overdue flags |
| ✈️ **OFW Remittance** | Track padala received, plan how each remittance is split (needs / savings / emergency / business), set savings goals with an estimated time to finish |
| 🌀 **Disaster Fund** | Typhoon emergency fund sized from your actual expenses, readiness checklist, microinsurance claim filing and tracking, emergency hotlines |
| 🛡️ **Security Center** | See below |

## 🔐 Sign in, sign up and onboarding

**Demo logins** (shown on the sign-in card, with *Fill in* buttons). They work from either tab (Business or Bank), and signing in again keeps what you added; the first sign-in on a device loads the sample data:

| | Login | PIN | What's inside |
|---|---|---|---|
| Business, sample data | `demo@centimo.app` | `4826` | Six months of a demo store |
| Business, empty | `new@centimo.app` | `4826` | Nothing: no sales, customers, bills or alerts |
| Bank / lender | `officer@centimo.app` | `4826` | A demo rural bank's loan book |

**Receipt scanning on phones.** Books → *Scan a receipt* (or **+** → *Scan a receipt*) has *Take photo* (opens the camera) and *Choose photo* (gallery). The text is read on the phone itself; the first scan downloads the reader (~7 MB), then it works offline.

## 🎨 Theme & layout

The palette button in the top bar (or *More → Theme & layout* on a phone) changes how the app looks on this device, in both the business app and the bank workspace:

- **Workspace theme:** ten accents, each re-tinting the whole palette: Ginto (Centimo gold, the default), Dagat, Pandan, Gumamela, Mangga, Ube, Langit, Lumot, Kalamansi and Perlas. Every accent keeps black text readable on it (6:1 contrast or better).
- **Appearance:** dark or light.
- **Navigation:** on a computer, the full sidebar, a collapsed icon rail, or a floating dock at the bottom; on a phone, the tab bar or a floating dock.

It is saved on the device (`src/lib/look.ts`, `src/components/LookMenu.tsx`).

**One frame for every page.** Every page, business and bank, shares the same layout: on a computer it sits in a rounded app window beside the menu, under a monospace trail (CENTIMO / ACCOUNTING / CHART OF ACCOUNTS), a title and one line on what the page is for, with matching cards, number tiles and table headers.

## 🐶 Centi, the money buddy

<img src="docs/screens/centimo/401-mobile-centi-dog.png" width="240" alt="Centi the dog">

Centi is Centimo’s mascot: a brown-and-white aspin (Filipino street dog) with one floppy ear, a white blaze and a red collar with a gold ₱ coin tag (six moods: happy, wave, think, wow, cheer, sleep), and an assistant that lives in the corner of every screen. Tap it and type like you talk, in English, Tagalog or Hiligaynon:

- **Record:** "sold 850 gcash", "gastos 300 pamasahe kahapon". Centi shows what it understood and records it only after you tap *Add it*; *Undo* takes it back.
- **Ask:** "profit this month", "sales last week", "top expenses", "who owes me?", "bills due", "low stock", "credit score", "tax estimate", "scam alerts".
- **Go:** "open invoices", "scan a receipt", "teach me POS", "tutorials".

It runs entirely on the phone, reading the books saved there (`src/lib/buddy.ts`), so it works offline and nothing is sent anywhere. It understands common phrasings, not everything a cloud chatbot would.

**Tutorials, a little at a time** (`src/lib/tours.ts`, `src/components/Coach.tsx`):
1. **First sign-in:** a 7-step tour of the basics with a spotlight on each part (record button, Home, Bantay, Tasks, Centi). It can be skipped.
2. **First visit to a feature:** Centi offers that feature's 1–4 step guide (Books, POS, Invoices, Inventory, Bills, Tax, Credit, Budgets, Bantay, Reports). *Not now* never asks again.
3. **Now and then:** at most one tip per visit introduces the next connected feature when it becomes useful, e.g. after the first record → where it goes; after 5 records → your credit score; after a few expenses → budgets.

Every tutorial can be replayed from *More → Tutorials with Centi* or by asking Centi "tutorials". Brand files: `public/brand/centimo/centi-*.svg`.

**Centi in the side menu.** On a computer, *Ask Centi* sits at the top of the menu (⌘J or Ctrl+J from anywhere) and the chat opens beside the menu, so you can keep moving between pages while it stays open. Centi shows when it is typing. In the collapsed menu it is Centi's head at the top, and every icon shows its name when you point at it. With the floating dock, and on phones, Centi stays in the corner. The menu shows Centi's head only. The corner button slides out of the way while you scroll down and comes back when you stop, and it steps aside during a tutorial; a tutorial card is placed next to what it points at, never on top of it.

**Light menu.** In light mode the side menu turns light too (and stays dark in dark mode), in the business app and the bank workspace.

**Scam breakdown.** When the Security Center scans a text or email, it says in one line why it is a scam, then shows the message with every suspicious part highlighted and numbered (sender, links, urgent words, fees, prizes). Each number has its own explanation of why that part is a red flag and how much it adds to the risk score.

**Scan texts and emails from the phone.** Install Centimo on Android and it appears in the Share menu of Messages, Gmail, Messenger and Viber: share a suspicious text or email to Centimo and it opens the Security Center, scans it straight away and warns you (an in-app alert, and a phone notification if device alerts are on). On iPhone, copy the message and tap *Paste & scan*, or use a Shortcut that opens `…/bank/?text=` with the message. The check runs on the phone; nothing is uploaded. Centimo can't read your texts or inbox by itself: it only sees what you share.

**Centi for lenders.** The bank workspace has its own Centi (`src/lib/bankBuddy.ts`) that reads the loan book on the device: "how is the portfolio?", "applications to review" (with its suggestion for each: approve, look closer or decline; the officer decides), "who is late?", "due this week", "early warnings", "scams on members", or a borrower's name ("tell me about Rosa"). It only answers and opens pages; decisions, payments and reminders stay on their pages. Its tutorials (`src/lib/bankTours.ts`): a 7-step basics tour on the first sign-in (portfolio, Applications, Collections, Early warnings, Centi), a short guide the first time each page is opened, and tips when they matter (applications waiting, late loans, critical warnings, scams aimed at members). Replay any of them from *More → Tutorials with Centi* (phone) or *Tutorials* in the sidebar.



`#/login` and `#/signup` are one card. Sign in sits on one side, with a welcome panel on the other. Pressing **Sign up** runs a diagonal curtain transition: the panel sweeps across the card, then lifts on the opposite side to show the sign-up form. On phones the panel sits on top and a gold wipe plays instead.

Both forms start with a **Business / Bank or lender** switch, so each kind of user gets their own setup and dashboard:

| | Business | Bank / lender |
|---|---|---|
| Sign up | Name, mobile or email, PIN | Name, work email or mobile, staff PIN |
| Onboarding (3 steps) | Information → Funding (bank / card / e-wallet, last 4 kept; code check first) → Review | Institution → Lending setup (products, reminder language, demo or empty loan book) → Review |
| Code check (Data Privacy Act) | Before showing or changing your contact, linking accounts, adding an ID, applying for a loan or sharing records | Before opening a member's details or application, changing your name, or adding your staff ID (in Settings, last 4 kept) |
| Lands on | Business dashboard (`#/dashboard`) | Bank workspace (`#/bank/portfolio`) |

Sign-in checks the mobile number or email as well as the PIN. PINs are stored only as salted SHA-256 hashes.

## 🏦 Bank workspace (`#/bank`)

A separate workspace for loan officers at rural banks, cooperatives and microfinance lenders. It has its own sign-in with a staff PIN, stored as a salted hash. You can also try it with a fictional demo portfolio: 22 Iloilo businesses, all marked "(demo)".

| Page | What it does |
|---|---|
| **My desk** (loan officers) | What to do today: applications to decide, records to double-check, payments to collect this week, borrowers to call, early warnings |
| **Bank dashboard** (managers) | Loans outstanding, how much of the book is backed by statements, your team's queue, and everything below |
| **Portfolio** | Loans outstanding, collections vs the same day last month, payments due in 7 days, PAR 30, lent vs collected chart, risk mix, aging, application pipeline, early warnings, review queue, loan book CSV export |
| **Applications** | A **Records** column: each application gets a record check (sales backed by bank or e-wallet statements, till vs digital share, statement gap, sudden jumps, too-round or repeated numbers, margin that's too good) labelled **Backed by statements**, **Partly proven — check first** or **Numbers look padded**, with each red flag and what to ask the owner for. Padded records turn a suggested approval into a review. Queue ranked by score, share of profit taken by the installment, document checklist and days waiting. A suggested decision comes with reasons; the officer approves, requests documents, declines with a reason, or slides to disburse |
| **Borrowers** | Search and risk-band filter; borrower profile with records-based metrics, signals, loans and reminders |
| **Collections** | Aging buckets, past due / due in 7 days / paid this month, record a payment, payment reminders in Hiligaynon, Tagalog or English (never with links) |
| **Early warnings** | Missed payments, sales drops, stale bookkeeping, late tax filing, scam attempts and missing documents, with a "reviewed" status |
| **Member protection** | Scam attempts caught on members' phones (opt-in), members to check on, advisory composer in three languages |
| **Shared reports** | Open a report a business shared from Centimo; it becomes an application in the queue |
| **Settings** | Institution, officer, role, staff PIN, lock, reset demo |

Approving, declining or disbursing a loan, exporting the loan book and resetting the demo ask for the staff PIN again; Settings and Reports open behind a PIN wall. **Settings → Backup** downloads an encrypted backup or saves it to Google Drive / iCloud, and restores it on another device.

Loan applications made in the business app on the same device appear in the bank queue, and decisions flow back to the business app.

## 🛡️ Security Center: scam, phishing and cyber-attack detection

- **Scam message scanner.** Paste any SMS, chat or email. It detects OTP/PIN phishing, account-suspension threats, fake raffles, task/job scams, investment scams, family-emergency scams, parcel/customs fees, upfront-fee loan scams and "wrong send" scams, in **English, Tagalog and Hiligaynon**. It also flags company messages sent from personal 09xx numbers. You get a risk score, the red flags it found, and what to do next.
- **Phishing link checker.** Catches look-alike bank and e-wallet domains (`bd0-online.xyz`, `landbnk.com`), typosquats, number-for-letter swaps, punycode, raw IP addresses, link shorteners, risky TLDs, `@` tricks and bait words. It knows the official domains of major PH banks, e-wallets and agencies. Links are checked offline and never opened.
- **Transfer guard.** Holds risky transfers before they go out: amount spikes, large sends to new recipients, account draining (≥80% of balance), rapid-fire transfers, late-night transfers, and transfers right after a password change.
- **Login and attack monitor.** Detects brute-force attacks (5 fails in 15 min, then a temporary lock), a password guessed after repeated failures, new-device sign-ins and **impossible travel** (logins too far apart for the time between them). It includes one-click attack simulations for demos.
- **Notifications.** Pop-up warnings, a notification bell with unread count, an alert log, and optional device notifications for critical alerts.

All detection is rule-based and explainable: every warning says *why*. That matters to banks and regulators, and it works offline on cheap phones.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 38 unit tests for scoring + detection engines
npm run build      # static site in dist/ (deploy to Vercel, Netlify, GitHub Pages)
```

### Install on a phone (PWA)

Opened from the home screen, Centimo starts on the branded sign-in page (Sign up leads to the setup steps) until you sign in on that phone. After that it opens straight to the PIN lock. Every text box is 16px so iPhone doesn't zoom in, and the status bar is solid, so nothing sits under the clock and battery.

Deploy `dist/` to any HTTPS host (Vercel, Netlify, GitHub Pages), open it on your phone, then:
- **Android (Chrome):** tap **Install the app** on the website, or ⋮ menu → *Install app*
- **iPhone (Safari):** Share → *Add to Home Screen*

### Build native Android / iOS apps (app stores)

```bash
npm run cap:add    # one time: creates android/ and ios/ projects
npm run android    # builds, syncs and opens Android Studio → Run or Build APK/AAB
npm run ios        # builds, syncs and opens Xcode (macOS only)
```

You need Android Studio for Android, and a Mac with Xcode for iOS. Change `appId` in `capacitor.config.ts` to a domain you own before publishing.

The app ships with a demo store ("Inday Rosa's Sari-Sari & Kakanin", Jaro, Iloilo City) so every screen has data. Use **Reset demo data** in the sidebar to start a presentation fresh. Data is stored only in the browser (localStorage).

## Project layout

```
src/lib/creditScore.ts   alternative-data credit scoring
src/lib/scamDetector.ts  SMS/chat scam detection (EN/TL/HIL)
src/lib/urlChecker.ts    phishing link analysis
src/lib/monitors.ts      transfer + login anomaly detection
src/lib/finance.ts       monthly summaries, amortization
src/lib/invoices.ts      invoice status, aging, utang list, pay links, reminders
src/lib/inventory.ts     stock alerts, item profit, days of stock
src/lib/receiptParser.ts reads totals/VAT/dates from receipt text
src/lib/ocr.ts           on-device OCR (tesseract.js, self-hosted in public/ocr)
src/lib/tax.ts           BIR estimates and filing calendar
src/lib/statements.ts    P&L, balance sheet, cash flow
src/lib/filing.ts        return schedules (BIR + VAT/GST abroad), due dates, status, compliance
src/lib/jurisdictions.ts country presets (authority, portal, currency, VAT/GST rules)
src/lib/share.ts         consent snapshots, link encoding, fingerprint, lender signals
src/lib/accounting.ts    bills, recurring posting, bank rules + CSV import, chart of accounts, search, setup tasks
src/lib/account.ts       PIN hashing (salted SHA-256), PIN strength rules
src/lib/budgets.ts       budget status, spending insights
src/lib/activity.ts      recent-activity feed, weekly / monthly cash-flow buckets
src/Onboarding.tsx       business setup: information, verification, funding, review (#/setup)
src/LockScreen.tsx       PIN lock screen
src/Auth.tsx             curtain sign-in / sign-up card with the business / bank switch
src/bank/BankOnboarding.tsx  4-step setup for bank staff (#/bank/setup)
src/lib/bank.ts          loan positions, portfolio, PAR, aging, early warnings, assessments, demo portfolio
src/lib/bankStore.tsx    bank workspace state (centimo.bank.v1) + business-app applications
src/bank/*               bank workspace: shell, sign-in, portfolio, applications, borrowers, collections, warnings, protection
src/pages/*              one file per module
src/Site.tsx             public website / landing page
src/lib/device.ts        dark mode, PWA install, offline detection
public/icons/            app icons (SVG + PNG, maskable)
```

## Brand

The app is called **Centimo** (*céntimo*: a cent, 1/100 of a peso or euro), tagline "Every centimo counts".
Logo concepts are in `public/brand/centimo/` (each in gold, black and white, plus a 512px app-icon version) and on the boards at `docs/brand/centimo-logos.png` (1–9) and `docs/brand/centimo-logos-2.png` (10–18).
The app icon still uses the split-coin mark (concept 1) until a final logo is chosen.

**Animated logo** (split coin): `public/brand/centimo/split-coin-intro-{dark,light,mark}.svg` play once (the halves slide together, a shine sweeps across, then the name appears) and `split-coin-loader.svg` loops. They are plain animated SVGs (no JavaScript, and they respect reduced-motion settings). The app uses them for the loading splash, the sidebar and website logos, and the onboarding "ready" screen. For sharing: `docs/brand/centimo-intro.mp4`, `centimo-intro.gif` and `centimo-loader.gif`.

**App shell motion.** The sidebar's active item is a **sliding pill**: the edge in the direction of travel moves first and the other edge catches up, so it stretches toward the new page and settles. Pages fade and rise in, and every page has breadcrumbs (Centimo › group › page) with back and forward buttons.

**Walkthrough video.** `docs/video/centimo-onboarding-to-dashboard.mp4` (2:40, 1440×900) goes from the website through sign-up and every onboarding step to the dashboard, then clicks each sidebar page and topbar button so the animations show. Re-record with `node scripts/brand/record-walkthrough.cjs` against `npx vite preview --port 4173`, then encode the frames with the ffmpeg concat list it writes.

**Screenshots.** `docs/screens/centimo/` has every screen at 2× (desktop and iPhone): `00-overview.png` puts them all on one sheet; `01–09` the website; `20–30` dashboards (Home, cash flow, activity, budgets, profile, reports, security, slide-to-pay); `31, 32, 34` lock screen and light mode; `40–47` mobile; `50–52` animation frame strips (logo intro, sliding pill, count-up); `80–108` the curtain sign-in, demo logins and phone receipt scanning; `110` (phone) and `120` (desktop) the empty account, Centi and the tutorials; `130` Centi's moods; `140` (phone) and `141` (desktop) Centi and the tutorials in the bank workspace; `150–160` theme & layout (accent themes, light/dark, sidebar, collapsed, floating dock); `170–181` every page in the shared frame (app window, trail, title block); `190–196` Centi in the side menu; `209–212` sharing a scam email from the phone (unlock, alert, breakdown, how-to card); `200–207` tutorial cards that don't cover the screen, the light menu, the head-only Centi and the scam breakdown; the curtain sign-in / sign-up card (business and bank, dark and light, phone), both 4-step onboardings and where they land; `60–77` the bank workspace (setup, portfolio, applications, borrower, collections, payment, reminder, warnings, member protection, shared reports, settings, light mode, sign in, mobile).

**Sign in / sign up.** `#/login` and `#/signup` are a split page: the brand side (animated logo, a floating balance card with growing bars, a blocked-scam card) and a form with **Sign in** (PIN, show/hide, forgot PIN) and **Sign up** (name, mobile or email, PIN with a strength meter, a no-OTP promise), which continues into onboarding at the business step.

**User flow.** `docs/brand/centimo-user-flow.png` maps the whole journey: open → splash → landing → log in or register → business → identity → funding → Home and every branch, through to log out and the lock screen. Regenerate it with `node scripts/brand/render-flow.cjs` (source: `scripts/brand/user-flow.html`).

**Landing page.** Navigation, hero, a recognition strip (3rd place at an inter-university hackathon in Iloilo City), features, security (with how accounts are protected), four-step how it works, "by the numbers" (product facts only, no made-up user statistics), lenders, platforms, integrations (bank/e-wallet CSV, PDF, SMS/chat reminders, tax forms; no implied partnerships), pricing (free during the pilot; paid plans marked as planned), FAQ and a final call to action.

**Motion & reel.** Amounts on Home count up, charts grow in, menus pop open, cards cascade in, bills are paid with a **slide-to-pay** control (Enter or Space also works), and empty lists show an animated "All caught up" state. Everything respects the phone's reduce-motion setting. `docs/brand/centimo-reel.mp4` is a 12-second vertical (1080×1920) promo recorded from the real app; regenerate it with `node scripts/reel/record.cjs` while `npx vite preview --port 4173` is running.

Three colours only: black `#0A0A0A`, gold `#D4AF37` and white `#FFFFFF`. All other tones are mixes of these.
The mark is a **split coin**: a coin cut on a slant with the right half lifted, meaning value that rises. It doesn't depend on the product name. A stepped **P** monogram is the alternate. The files are in `public/brand/` (gold, black and white SVGs), and the brand board is `docs/brand/brand-board.png`.

## About automatic filing and bank sharing

- **Stage 1 (built):** Centimo prepares the returns and guides the owner, who files on eBIRForms and pays through an authorized channel. Centimo never asks for BIR credentials.
- **Stage 2 to 3 (future):** submitting returns directly requires BIR accreditation as an eTSP (RMC 64-2021) and a payment partner (an Authorized Agent Bank or e-wallet). Issuing official BIR receipts and invoices from the POS would require CAS / EIS accreditation.
- **Bank sharing:** with no backend, the report travels inside the link. Expiry is enforced by the viewer page, but a link can't be recalled once sent. A production version would serve reports from a server that checks consent on every view, with revocation and audit logs, following the Data Privacy Act (RA 10173).

## Roadmap ideas

- Backend (Supabase/Firebase) with real accounts, and a lender portal for cooperatives and rural banks
- SMS reminders and alerts through an SMS gateway
- OCR for receipts and IDs; voice entry in Hiligaynon
- Optional AI (LLM) second opinion on messages the rules mark "suspicious"
- Shared scam-report database so one report protects everyone
- Compliance work: Data Privacy Act (RA 10173), BSP rules on consumer protection and IT risk

> Estimates (tax, credit score, loan amount) are for guidance only and are not financial, tax or legal advice. Tax rates follow the TRAIN law schedule effective 2023 (graduated rates, 8% option, 3% percentage tax, 12% VAT, ₱3M threshold). Verify against current BIR rules before filing.

## 🔐 Verify with a code before personal details (Data Privacy Act)

Setup no longer asks for an ID. Instead, Centimo checks it's really you **at the moment personal information is seen or typed**:

- Showing your full mobile number or email, editing your name or contact, linking a bank, card or wallet, adding an ID, applying for a loan, or sharing records with a lender.
- Centimo sends a **6-digit code** to your mobile number (text) or email, shown masked like `0917•••4567`. The code works for 5 minutes and 5 tries, and you can ask for a new one after 30 seconds.
- Once confirmed, you aren't asked again for 30 days, or until you change your number or email. Home shows a "Verify your email / mobile number" reminder until then.
- Only the fact that it was verified (which contact, text or email, and when) is saved. The code itself is never stored.
- **Bank staff too:** opening a member's details or loan application asks for a code sent to the staff member's work email or mobile. Bank setup no longer has a "Verify staff" step; the staff ID is added in Settings after the code check.
- **Demo:** this version has no text or email service, so the code appears in a box marked "Demo only: nothing is really sent". A live version would send it through an SMS and email provider.

<p><img src="docs/screens/centimo/703-mobile-setup-link-verify.png" width="220" alt="Code check when linking a bank"> <img src="docs/screens/centimo/701-mobile-verify-code.png" width="220" alt="Enter the 6-digit code"> <img src="docs/screens/centimo/702-mobile-profile-verified.png" width="220" alt="Profile after verifying"> <img src="docs/screens/centimo/711-mobile-bank-verify.png" width="220" alt="Bank staff code check before member details"></p>

## 💸 Send money in 3 steps, and My money

Following the app flow chart: **Home → Send money → Select recipient → Enter amount → Confirm & pay.**

- **Send money** button on Home, under the big buttons.
- **Step 1, Recipient:** search past recipients and suppliers, or type a new name.
- **Step 2, Amount:** big amount box, quick ₱100 / ₱500 / ₱1,000 / ₱5,000 chips, InstaPay / PESONet / e-wallet, optional note. You can't go past your balance.
- **Step 3, Confirm & pay:** summary with the balance after. The scam guard says up front if something looks off. Pay asks for your PIN, then the button turns into a spinner and a check, and you land on a "Sent!" screen. Risky transfers (new name and a big amount) are held, with Cancel or "I verified it".
- **My money** on Home now opens a sheet: all your money together, bank vs cash drawer, and your card wallet (banks, cards, e-wallets) with Send and Link buttons.

| Home | Who | How much | Check & pay | Sent | Held |
|---|---|---|---|---|---|
| ![](docs/screens/centimo/872-home-send-button.png) | ![](docs/screens/centimo/873-send-step1.png) | ![](docs/screens/centimo/874-send-step2.png) | ![](docs/screens/centimo/875-send-step3.png) | ![](docs/screens/centimo/877-send-done.png) | ![](docs/screens/centimo/878-send-held.png) |

![My money sheet](docs/screens/centimo/871-my-money-sheet.png)

## 🔢 Rolling numbers, morphing Pay/Send buttons, moving lists

- **Rolling numbers (money only):** peso amounts roll digit by digit to their new value, like a meter, instead of swapping: the balance, Home money, the Sell total and cart lines, the money cards, and the bank dashboard's money totals. Other numbers (credit score, late-payment %) change normally. Screen readers and copy-paste still get the plain number.
- **Pay button (Sell, utang/invoice payment):** tap it and it shrinks into a round spinner, turns into a gold check mark, then goes back to its label. The cart clears or the sheet closes only after the check shows.
- **Send button (Security → Transfer guard):** same morph. If the PIN is wrong, there isn't enough money, or the scam guard holds the transfer, the button shakes and goes back without a check mark.
- **Moving lists:** new rows fade in with a gold flash, removed rows slide out, and the other rows glide to their new spot. Used for the cart, recent transfers, utang and invoice lists, and Home's to-do and "Today so far".
- With "reduce motion" turned on, numbers change straight away and buttons don't move.

| Cart list | Total rolling | Pay: spinner | Pay: check | Balance | Transfers | Utang |
|---|---|---|---|---|---|---|
| ![](docs/screens/centimo/851-cart-list.png) | ![](docs/screens/centimo/852-total-rolling.png) | ![](docs/screens/centimo/853-pay-spinner.png) | ![](docs/screens/centimo/854-pay-check.png) | ![](docs/screens/centimo/857-balance-rolling.png) | ![](docs/screens/centimo/858-transfer-list.png) | ![](docs/screens/centimo/860-utang-list.png) |

## 💳 Bank, card and wallet cards

Linked accounts in Profile (and in setup) now look like real cards in a wallet: a black debit card with a gold chip, a dark-gold bank card, and a gold mobile wallet card. Only the name you typed and the **last 4 digits** ever show. Centimo never asks for or saves a full card or account number.
- **Live preview:** while you type the bank name and last 4 digits, a card fills in above the form. Each digit pops in.
- **Linking:** tap Link and the preview card flies into the wallet, flips into place and shines once.
- **Wallet stack:** cards stack like a real wallet. Tap one to pull it out and see **Make primary** or **Unlink**.
- **Unlinking:** the card slides out to the side and the others close the gap.
- Banks and wallets in the demo are made-up names marked "(demo)". No real bank logos are used.

| Typing | Flying in | Wallet | Pulled out | Setup |
|---|---|---|---|---|
| ![](docs/screens/centimo/841-card-preview.png) | ![](docs/screens/centimo/842-card-flying.png) | ![](docs/screens/centimo/843-wallet-stack.png) | ![](docs/screens/centimo/844-card-open.png) | ![](docs/screens/centimo/846-setup-wallet.png) |

## ➕ Adding and removing cards on Home

Tap **Add a card** (the dashed box at the end of "Business at a glance") or the Customise button. Pick the cards you want, then tap **Done**:
- Cards you turned off fold away, and the other cards slide into their new places instead of jumping.
- Cards you turned on fly up into place with a gold glow and a "New" tag. The page scrolls to them so you see where they went.
- A card with nothing to show yet says "shows once you have records" in the list, and Centimo tells you when you add it.

| Leaving (desktop) | Flying in (desktop) | Pick cards (phone) | Added (phone) |
|---|---|---|---|
| ![](docs/screens/centimo/821-card-leaving.png) | ![](docs/screens/centimo/822-card-flying-in.png) | ![](docs/screens/centimo/831-customise-picks.png) | ![](docs/screens/centimo/833-card-added.png) |

## 🎬 Home builds itself when you open the app

The first time you open Centimo in a visit, the screen puts itself together: the black menu slides in and fills up, the top bar drops down, then the Today card, the big buttons and the to-do list rise one after another. Numbers count up from zero, and the money cards draw small bars for the last 14 days (gold = money in, grey = a day you lost money). The budget card shows a striped bar for how much of the budget is used.

It plays once per visit. Going back to Home later stays quick. People who turn on "reduce motion" on their phone see no animation.

| Building (desktop) | Done (desktop) | Money cards |
|---|---|---|
| ![](docs/screens/centimo/801-build-mid.png) | ![](docs/screens/centimo/802-build-done.png) | ![](docs/screens/centimo/803-money-cards.png) |

| Building (phone) | Done (phone) |
|---|---|
| ![](docs/screens/centimo/811-build-mid.png) | ![](docs/screens/centimo/812-build-done.png) |

## ✨ Brand intro, sign in and setup animations

- **Brand intro:** when the app opens, the two halves of the Centimo coin meet, the coin flips and shines, "Centimo" rises letter by letter, then gold waves sweep up and lift away to show the page. It plays once per visit, never blocks a tap, and is skipped for people who turn on "reduce motion".
- **Sign in / sign up:** a black-and-gold wave header. Switching between sign in and sign up (or Business and Bank) reshapes the waves, swaps the title and slides the forms sideways while each field arrives one by one.
- **Setup steps:** the wave header changes shape on every step and steps slide forward or back in the direction you move. Finishing sets off a shower of gold coins.

<p><img src="docs/screens/centimo/601-mobile-splash.png" width="180" alt="Brand intro"> <img src="docs/screens/centimo/602-mobile-sign-in-waves.png" width="180" alt="Sign in"> <img src="docs/screens/centimo/603-mobile-sign-up-waves.png" width="180" alt="Sign up"> <img src="docs/screens/centimo/604-mobile-setup-waves.png" width="180" alt="Setup step"> <img src="docs/screens/centimo/605-mobile-setup-done.png" width="180" alt="Setup done"></p>

## 🏠 Easy Home screen

Home now starts with what a store owner needs every day:

- **Today card:** money in, money out and profit for today only.
- **Four big buttons:** Sale, Expense, Utang and My money. One tap each, no menus.
- **Things to do today:** the top 3 jobs (remind someone who owes you, pay a bill, count your cash), each with its own button.
- **Today so far:** everything recorded today, newest first.

Charts and reports are still below, under "Business at a glance".

<p><img src="docs/screens/centimo/501-mobile-home-easy.png" width="260" alt="Easy Home on a phone"> <img src="docs/screens/centimo/506-mobile-home-todo.png" width="260" alt="Things to do today"></p>
<img src="docs/screens/centimo/505-desktop-home-easy.png" width="820" alt="Easy Home on a computer">

## 🧭 Everyday shortcuts

- **Hide amounts:** one eye button at the top hides every peso amount on money pages (Home, My store, reports, loans and more). Books and the chart of accounts stay visible.
- **No ₱0 boxes:** Home only shows boxes that have something in them. A new store sees a short "start here" card.
- **Quick add on My store:** each tab has a small form at the top: person, item and price. It saves a sale, a product, an utang (due in 7 days) or something you owe.
- **Scan a receipt** from the + button or Home opens the camera straight away.
- **Scam checker:** the paste box comes first, then the result, then the protection status.
- **Chart of accounts in 5 boxes:** what you own, what you owe, truly yours, money earned and money spent. The full list is one tap away for accountants.
- **Updates itself:** the installed app checks for a new version when you open it. Profile shows the version.

<img src="docs/screens/centimo/301-mobile-home-privacy.png" width="240" alt="Home with amounts hidden"> <img src="docs/screens/centimo/302-mobile-accounts-simple.png" width="240" alt="Chart of accounts in 5 boxes"> <img src="docs/screens/centimo/303-mobile-security.png" width="240" alt="Scam checker with paste box first">

## 💾 Backups and asking for the PIN again

Making a backup has two steps so it works on iPhone too: tap **Make a backup** and enter your PIN, then choose **Save to Files** (iPhone), **Download to this device**, or **Google Drive / iCloud / email**.

<img src="docs/screens/centimo/307-desktop-backup-ready.png" width="420" alt="Backup ready to save">

- **Backup & restore (free):** Profile → Backup (business) and Settings → Backup (bank). Download an encrypted file (AES-GCM, key from your PIN), save it to Google Drive or iCloud through the phone's share sheet, and restore it on a new phone from the sign-in screen ("New phone? Restore from a backup"). A reminder shows if you've never backed up or it's been over a week.
- **PIN again:** money and personal pages (banking, credit score, loans, sharing, filing, remittance, profile) and actions (sending money, sharing a report, applying for a loan, resetting data) ask for the PIN again. Choose *every time*, *after 2 minutes* or *after 10 minutes*. Five wrong tries means a 30-second wait.
- **Honest scam results:** when nothing matches, the scanner says *"No known scam signs — but that's not a guarantee"* and reminds you never to share your OTP or PIN.
