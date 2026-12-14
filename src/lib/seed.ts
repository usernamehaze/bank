import { JURISDICTIONS } from './jurisdictions';
import type { AppState, Entry, Invoice, PosSale, Product } from './types';

/** Small deterministic PRNG so demo data looks the same every reset. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Next date (YYYY-MM-DD) with the given day of month, after today. */
const nextDayOfMonth = (now: Date, dom: number) => {
  const d = new Date(now.getFullYear(), now.getMonth(), dom);
  if (d <= now) d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const ILOILO = { city: 'Iloilo City', lat: 10.7202, lon: 122.5621 };

export function seedState(now = new Date()): AppState {
  const rand = rng(42);
  const entries: Entry[] = [];
  const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  let id = 0;
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const date = d.toISOString().slice(0, 10);
    const monthIdx = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth();
    const growth = 1 + monthIdx * 0.03;
    if (rand() < 0.1) continue; // some days closed / not logged
    const daily = (1500 + rand() * 900) * growth;
    entries.push({ id: `e${id++}`, date, type: 'sale', amount: Math.round(daily * 0.55), category: 'Store sales', method: 'cash' });
    entries.push({ id: `e${id++}`, date, type: 'sale', amount: Math.round(daily * 0.45), category: 'Store sales', method: 'ewallet' });
    if (d.getDay() === 1) entries.push({ id: `e${id++}`, date, type: 'expense', amount: Math.round(7000 * growth + rand() * 1500), category: 'Inventory / restock', method: 'bank' });
    if (d.getDate() === 5) entries.push({ id: `e${id++}`, date, type: 'expense', amount: 2400 + Math.round(rand() * 600), category: 'Electricity', method: 'ewallet' });
    if (d.getDate() === 8) entries.push({ id: `e${id++}`, date, type: 'expense', amount: 450, category: 'Water', method: 'ewallet' });
    if (d.getDate() === 15) entries.push({ id: `e${id++}`, date, type: 'expense', amount: 3000, category: 'Rent', method: 'cash' });
    if (rand() < 0.15) entries.push({ id: `e${id++}`, date, type: 'expense', amount: Math.round(150 + rand() * 400), category: 'Transport', method: 'cash' });
  }

  const iso = (daysAgo: number, h = 10, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const day = (daysAgo: number) => iso(daysAgo).slice(0, 10);

  const products: Product[] = [
    { id: 'p1', name: 'Pancit canton (instant)', category: 'Noodles', unit: 'pack', cost: 14, price: 18, stock: 64, reorderLevel: 24 },
    { id: 'p2', name: 'Coffee 3-in-1 sachet', category: 'Drinks', unit: 'sachet', cost: 8, price: 11, stock: 120, reorderLevel: 40 },
    { id: 'p3', name: 'Canned sardines', category: 'Canned goods', unit: 'can', cost: 21, price: 27, stock: 9, reorderLevel: 18 },
    { id: 'p4', name: 'Rice (per kilo)', category: 'Rice', unit: 'kg', cost: 46, price: 54, stock: 38, reorderLevel: 25 },
    { id: 'p5', name: 'Cooking oil 1L', category: 'Cooking', unit: 'bottle', cost: 88, price: 105, stock: 7, reorderLevel: 6 },
    { id: 'p6', name: 'Soft drink 1.5L', category: 'Drinks', unit: 'bottle', cost: 62, price: 75, stock: 18, reorderLevel: 12 },
    { id: 'p7', name: 'Pandesal (pack of 10)', category: 'Bread', unit: 'pack', cost: 30, price: 40, stock: 12, reorderLevel: 10 },
    { id: 'p8', name: 'Eggs', category: 'Fresh', unit: 'pc', cost: 7.5, price: 9, stock: 4, reorderLevel: 30 },
    { id: 'p9', name: 'Shampoo sachet', category: 'Toiletries', unit: 'sachet', cost: 6, price: 8, stock: 85, reorderLevel: 30 },
    { id: 'p10', name: 'Laundry soap bar', category: 'Toiletries', unit: 'bar', cost: 22, price: 28, stock: 26, reorderLevel: 12 },
    { id: 'p11', name: 'Puto (kakanin)', category: 'Kakanin', unit: 'pc', cost: 4, price: 8, stock: 60, reorderLevel: 20 },
    { id: 'p12', name: 'Biko slice (kakanin)', category: 'Kakanin', unit: 'slice', cost: 9, price: 20, stock: 24, reorderLevel: 10 },
  ];

  // Recent POS history (last 14 days) for "best sellers" and days-of-stock estimates.
  const posSales: PosSale[] = [];
  for (let dAgo = 14; dAgo >= 1; dAgo--) {
    for (let k = 0; k < 6; k++) {
      const items = products
        .filter(() => rand() < 0.35)
        .slice(0, 3)
        .map((p) => ({ productId: p.id, name: p.name, qty: 1 + Math.floor(rand() * 3), price: p.price, cost: p.cost }));
      if (items.length) posSales.push({ id: `s${dAgo}-${k}`, time: iso(dAgo, 7 + k * 2, Math.floor(rand() * 59)), items, method: rand() < 0.45 ? 'ewallet' : 'cash' });
    }
  }

  const invoices: Invoice[] = [
    { id: 'i1', number: 'INV-0001', kind: 'invoice', customerId: 'c3', date: day(40), dueDate: day(10), items: [{ description: 'Pancit bilao (large)', qty: 3, price: 650 }, { description: 'Puto (100 pcs)', qty: 2, price: 650 }], payments: [{ id: 'pp1', date: day(20), amount: 1500, method: 'ewallet' }], notes: 'Barangay assembly catering' },
    { id: 'i2', number: 'INV-0002', kind: 'invoice', customerId: 'c4', date: day(12), dueDate: day(-18), items: [{ description: 'Biko trays for school event', qty: 4, price: 480 }], payments: [] },
    { id: 'i3', number: 'INV-0003', kind: 'invoice', customerId: 'c3', date: day(70), dueDate: day(55), items: [{ description: 'Kakanin assortment', qty: 1, price: 2200 }], payments: [{ id: 'pp2', date: day(52), amount: 2200, method: 'bank' }] },
    { id: 'i4', number: 'UT-0001', kind: 'utang', customerId: 'c1', date: day(19), dueDate: day(4), items: [{ description: 'Rice (per kilo)', qty: 5, price: 54, productId: 'p4' }, { description: 'Canned sardines', qty: 4, price: 27, productId: 'p3' }], payments: [{ id: 'pp3', date: day(9), amount: 150, method: 'cash' }] },
    { id: 'i5', number: 'UT-0002', kind: 'utang', customerId: 'c2', date: day(6), dueDate: day(-9), items: [{ description: 'Cooking oil 1L', qty: 1, price: 105, productId: 'p5' }, { description: 'Pancit canton (instant)', qty: 10, price: 18, productId: 'p1' }], payments: [] },
    { id: 'i6', number: 'UT-0003', kind: 'utang', customerId: 'c5', date: day(48), dueDate: day(33), items: [{ description: 'Groceries (assorted)', qty: 1, price: 860 }], payments: [] },
  ];

  return {
    customers: [
      { id: 'c1', name: 'Manang Nena', phone: '0917 555 0101', address: 'Purok 2, Jaro' },
      { id: 'c2', name: 'Dodong Ramos', phone: '0918 555 0102', address: 'Purok 3, Jaro' },
      { id: 'c3', name: 'Brgy. Tabuc Suba Council', phone: '033 555 0103', address: 'Barangay Hall, Jaro' },
      { id: 'c4', name: 'Jaro Elementary PTA', phone: '0919 555 0104' },
      { id: 'c5', name: 'Tiyo Berto', phone: '0920 555 0105', address: 'Purok 1, Jaro' },
    ],
    invoices,
    products,
    posSales,
    payment: { gcash: '0917 555 0199 (R. Dela Cruz)', bank: '' },
    tax: { country: 'PH', vatRegistered: false, incomeTaxOption: 'eight', tin: '' },
    // Earlier quarters already filed (nil returns: the store's records in Centimo start in the second half of the year).
    suppliers: [
      { id: 'v1', name: 'Panay Wholesale Trading', phone: '033 555 0201', terms: 15 },
      { id: 'v2', name: 'Jaro Rice Dealer', phone: '0917 555 0202', terms: 7 },
      { id: 'v3', name: 'Molo Kakanin Supplies', phone: '0918 555 0203', terms: 30 },
      { id: 'v4', name: 'Iloilo Ice & Water Co.', phone: '033 555 0204', terms: 0 },
    ],
    bills: [
      { id: 'b1', number: 'PWT-88213', supplierId: 'v1', date: day(20), dueDate: day(5), category: 'Inventory / restock', items: [{ description: 'Canned goods & noodles (assorted)', qty: 1, price: 6850 }], payments: [] },
      { id: 'b2', number: 'JRD-1142', supplierId: 'v2', date: day(6), dueDate: day(-1), category: 'Inventory / restock', items: [{ description: 'Rice, 2 sacks (50 kg)', qty: 2, price: 2350 }], payments: [] },
      { id: 'b3', number: 'MKS-0091', supplierId: 'v3', date: day(10), dueDate: day(-20), category: 'Supplies', items: [{ description: 'Banana leaves & glutinous rice', qty: 1, price: 1980 }], payments: [{ id: 'bp1', date: day(4), amount: 1000, method: 'cash' }] },
      { id: 'b4', number: 'IIW-5521', supplierId: 'v4', date: day(30), dueDate: day(30), category: 'Supplies', items: [{ description: 'Ice and purified water', qty: 1, price: 720 }], payments: [{ id: 'bp2', date: day(29), amount: 720, method: 'ewallet' }] },
    ],
    recurring: [
      { id: 'r1', name: 'Store rent', type: 'expense', amount: 3000, category: 'Rent', method: 'cash', frequency: 'monthly', nextDate: nextDayOfMonth(now, 15), active: true },
      { id: 'r2', name: 'Water bill', type: 'expense', amount: 450, category: 'Water', method: 'ewallet', frequency: 'monthly', nextDate: nextDayOfMonth(now, 8), active: true },
      { id: 'r3', name: 'Barangay catering contract', type: 'sale', amount: 2500, category: 'Services', method: 'bank', frequency: 'monthly', nextDate: nextDayOfMonth(now, 28), active: false },
    ],
    bankRules: [
      { id: 'rl1', contains: 'PANAY WHOLESALE', direction: 'out', category: 'Inventory / restock' },
      { id: 'rl2', contains: 'GCASH IN', direction: 'in', category: 'Store sales' },
      { id: 'rl3', contains: 'POWER', direction: 'out', category: 'Electricity' },
    ],
    bankFeed: [
      { id: 'bf1', date: day(1), description: 'GCASH IN - J. SANTOS', amount: 640, account: 'ewallet', status: 'review' },
      { id: 'bf2', date: day(1), description: 'INSTAPAY TO PANAY WHOLESALE TRADING', amount: -4280, account: 'bank', status: 'review' },
      { id: 'bf3', date: day(2), description: 'GCASH IN - M. REYES', amount: 315, account: 'ewallet', status: 'review' },
      { id: 'bf4', date: day(3), description: 'BILLS PAY - CITY POWER CO-OP', amount: -2610, account: 'ewallet', status: 'review' },
      { id: 'bf5', date: day(3), description: 'TRANSFER TO 0919***4471', amount: -1500, account: 'ewallet', status: 'review' },
      { id: 'bf6', date: day(4), description: 'BANK INTEREST', amount: 12.4, account: 'bank', status: 'review' },
      { id: 'bf7', date: day(5), description: 'POS PURCHASE - HARDWARE DEPOT', amount: -865, account: 'bank', status: 'review' },
    ],
    ui: { bookmarks: ['pos', 'invoices'], hiddenWidgets: [], privacy: false, sidebarCollapsed: false },
    account: {
      name: 'Rosa Dela Cruz', contact: '0917 555 0142',
      kyc: { status: 'verified', idType: 'National ID (PhilSys)', idLast4: '7731', verifiedAt: iso(170) },
      funding: [
        { id: 'fs1', kind: 'bank', provider: 'Rural bank savings', last4: '4471', primary: true },
        { id: 'fs2', kind: 'ewallet', provider: 'E-wallet', last4: '0142' },
      ],
      referralCode: 'ROSA-7K2Q',
      notify: { bills: true, tax: true, scams: true, stock: true, budgets: true },
    },
    budgets: [
      { id: 'bg1', category: 'Inventory / restock', limit: 9000 },
      { id: 'bg2', category: 'Electricity', limit: 2500 },
      { id: 'bg3', category: 'Transport', limit: 600 },
      { id: 'bg4', category: 'Rent', limit: 3000 },
      { id: 'bg5', category: 'Supplies', limit: 1200 },
    ],
    filings: [
      { key: `1701Q-${now.getFullYear()}-Q1`, form: '1701Q', period: `Q1 ${now.getFullYear()}`, payable: 0, lines: [{ label: 'Tax still due', amount: 0 }], filedAt: `${now.getFullYear()}-05-08`, filingRef: 'EBF-0508-21455' },
      { key: `1701Q-${now.getFullYear()}-Q2`, form: '1701Q', period: `Q2 ${now.getFullYear()}`, payable: 0, lines: [{ label: 'Tax still due', amount: 0 }], filedAt: `${now.getFullYear()}-08-11`, filingRef: 'EBF-0811-38820' },
    ].filter((f) => f.filedAt <= now.toISOString().slice(0, 10)),
    consents: [],
    certificates: [{ id: 'w1', date: day(25), payor: 'Brgy. Tabuc Suba Council', income: 1500, taxWithheld: 15 }],
    profile: {
      businessName: "Inday Rosa's Sari-Sari & Kakanin",
      owner: 'Rosa Dela Cruz',
      businessType: 'Sari-sari store / food',
      location: 'Jaro, Iloilo City',
      monthsOperating: 28,
      existingMonthlyDebt: 1500,
      billsOnTimeRate: 0.92,
      equipmentValue: 38000,
      cashOnHand: 6500,
      industry: 'Retail & food',
      legalType: 'Sole proprietor',
      role: 'Owner',
      employees: 'Just the owner',
    },
    entries,
    loans: [
      { id: 'L-1001', createdAt: day(12), applicant: 'Rosa Dela Cruz', business: "Inday Rosa's Sari-Sari & Kakanin", amount: 50000, termMonths: 12, annualRate: 0.2, purpose: 'Add a chest freezer and stock frozen goods', docs: ['Valid ID', 'Barangay business permit', 'Bookkeeping records (Centimo)'], status: 'review', creditScore: undefined, paymentsMade: 0 },
      { id: 'L-1002', createdAt: day(40), applicant: 'Jun Villanueva', business: 'JV Tricycle Parts', amount: 30000, termMonths: 6, annualRate: 0.22, purpose: 'Restock tires and spare parts', docs: ['Valid ID', 'DTI registration', 'Proof of address'], status: 'disbursed', creditScore: 702, disbursedAt: day(35), paymentsMade: 1 },
      { id: 'L-1003', createdAt: day(3), applicant: 'Marites Gonzaga', business: 'Gonzaga Bakeshop', amount: 120000, termMonths: 24, annualRate: 0.18, purpose: 'New oven', docs: ['Valid ID'], status: 'submitted', creditScore: 611, paymentsMade: 0 },
    ],
    remittances: [
      { id: 'r1', date: day(150), sender: 'Carlo (Dubai)', amount: 18000, channel: 'Bank transfer' },
      { id: 'r2', date: day(120), sender: 'Carlo (Dubai)', amount: 18000, channel: 'Bank transfer' },
      { id: 'r3', date: day(90), sender: 'Carlo (Dubai)', amount: 20000, channel: 'E-wallet' },
      { id: 'r4', date: day(60), sender: 'Carlo (Dubai)', amount: 18000, channel: 'Bank transfer' },
      { id: 'r5', date: day(30), sender: 'Carlo (Dubai)', amount: 22000, channel: 'Remittance center' },
    ],
    goals: [
      { id: 'g1', name: 'Tuition — Mika (2nd sem)', target: 35000, saved: 21000 },
      { id: 'g2', name: 'House roof repair', target: 60000, saved: 18000 },
      { id: 'g3', name: 'Store expansion', target: 100000, saved: 25000 },
    ],
    fund: {
      monthsTarget: 3,
      contributions: [
        { id: 'c1', date: day(90), amount: 5000 },
        { id: 'c2', date: day(60), amount: 5000 },
        { id: 'c3', date: day(30), amount: 6000 },
        { id: 'c4', date: day(5), amount: 4000 },
      ],
      checklist: { 'go-bag': true, 'docs-waterproof': true, 'stock-elevated': false, 'insurance': false, 'contacts': true, 'backup-records': false },
    },
    claims: [],
    alerts: [
      { id: 'a1', time: iso(2, 21, 14), severity: 'warning', source: 'message', title: 'Phishing SMS blocked', detail: 'A text pretending to be your e-wallet asked for your OTP. It was flagged and not opened.', read: false },
      { id: 'a2', time: iso(6, 9, 3), severity: 'info', source: 'system', title: 'Security tip', detail: 'Turn on biometric login and never share your OTP — even with "bank staff".', read: true },
    ],
    transfers: [
      { id: 't1', time: iso(28, 9), amount: 7500, recipient: 'Panay Grocery Supply', channel: 'InstaPay' },
      { id: 't2', time: iso(21, 9), amount: 8200, recipient: 'Panay Grocery Supply', channel: 'InstaPay' },
      { id: 't3', time: iso(18, 14), amount: 2600, recipient: 'MORE Power (electric)', channel: 'Bills pay' },
      { id: 't4', time: iso(14, 9), amount: 7900, recipient: 'Panay Grocery Supply', channel: 'InstaPay' },
      { id: 't5', time: iso(10, 16), amount: 1500, recipient: 'Coop loan payment', channel: 'PESONet' },
      { id: 't6', time: iso(7, 9), amount: 8100, recipient: 'Panay Grocery Supply', channel: 'InstaPay' },
    ],
    logins: [
      { id: 'l1', time: iso(3, 7, 30), success: true, device: 'Android – Samsung A15', location: ILOILO },
      { id: 'l2', time: iso(1, 7, 45), success: true, device: 'Android – Samsung A15', location: ILOILO },
    ],
    knownDevices: ['Android – Samsung A15'],
    accountBalance: 48500,
  };
}

/** A clean slate for a real business: same structure, no demo records. */
export function emptyState(profile: Partial<AppState['profile']>, country = 'PH', now = new Date()): AppState {
  const s = seedState(now);
  return {
    ...s,
    profile: {
      ...s.profile, businessName: '', owner: '', businessType: '', location: '', monthsOperating: 0, existingMonthlyDebt: 0,
      billsOnTimeRate: 1, equipmentValue: 0, cashOnHand: 0, industry: undefined, legalType: undefined, role: undefined, employees: undefined, ...profile,
    },
    entries: [], loans: [], remittances: [], goals: [], fund: { ...s.fund, contributions: [], checklist: {} }, claims: [],
    alerts: [], transfers: [], logins: [], knownDevices: s.knownDevices.slice(0, 1), accountBalance: 0,
    customers: [], invoices: [], products: [], posSales: [], payment: {}, certificates: [], filings: [], consents: [],
    tax: { ...s.tax, country, tin: '', intl: JURISDICTIONS.find((j) => j.code === country)?.preset, startedOn: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` }, suppliers: [], bills: [], recurring: [], bankRules: [], bankFeed: [],
    ui: { ...s.ui, bookmarks: [] },
    account: { name: profile.owner ?? '', contact: '', kyc: { status: 'none' }, funding: [], referralCode: s.account.referralCode, notify: s.account.notify },
    budgets: [],
  };
}
