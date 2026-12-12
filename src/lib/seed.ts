import type { AppState, Entry } from './types';

/** Small deterministic PRNG so demo data looks the same every reset. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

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

  return {
    profile: {
      businessName: "Inday Rosa's Sari-Sari & Kakanin",
      owner: 'Rosa Dela Cruz',
      businessType: 'Sari-sari store / food',
      location: 'Jaro, Iloilo City',
      monthsOperating: 28,
      existingMonthlyDebt: 1500,
      billsOnTimeRate: 0.92,
    },
    entries,
    loans: [
      { id: 'L-1001', createdAt: day(12), applicant: 'Rosa Dela Cruz', business: "Inday Rosa's Sari-Sari & Kakanin", amount: 50000, termMonths: 12, annualRate: 0.2, purpose: 'Add a chest freezer and stock frozen goods', docs: ['Valid ID', 'Barangay business permit', 'Bookkeeping records (Puhunan)'], status: 'review', creditScore: undefined, paymentsMade: 0 },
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
