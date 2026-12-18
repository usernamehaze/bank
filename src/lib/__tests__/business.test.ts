import { aging, customerBalances, decodePayLink, encodePayLink, invoiceBalance, invoiceStatus, nextInvoiceNumber, reminderText } from '../invoices';
import { fixDigits, parseAmount, parseDate, parseReceipt } from '../receiptParser';
import { compareOptions, computeQuarter, graduatedTax, upcomingDeadlines } from '../tax';
import { profitLoss } from '../statements';
import { daysOfStock, itemPerformance, lowStock } from '../inventory';
import type { Entry, Invoice, Product, TaxSettings } from '../types';

const inv = (id: string, due: string, price: number, paid = 0, customerId = 'c1'): Invoice => ({
  id, number: `INV-000${id}`, kind: 'invoice', customerId, date: '2026-11-01', dueDate: due,
  items: [{ description: 'Pancit bilao', qty: 2, price }], payments: paid ? [{ id: 'p', date: '2026-11-05', amount: paid, method: 'cash' }] : [],
});

describe('invoices', () => {
  it('computes balance and status', () => {
    expect(invoiceBalance(inv('1', '2026-12-01', 500, 300))).toBe(700);
    expect(invoiceStatus(inv('1', '2026-12-01', 500), '2026-12-10')).toBe('overdue');
    expect(invoiceStatus(inv('1', '2026-12-31', 500, 200), '2026-12-10')).toBe('partial');
    expect(invoiceStatus(inv('1', '2026-12-01', 500, 1000), '2026-12-10')).toBe('paid');
  });
  it('builds aging buckets and utang list', () => {
    const list = [inv('1', '2026-12-20', 100), inv('2', '2026-12-01', 100), inv('3', '2026-10-01', 100, 0, 'c2')];
    const a = aging(list, '2026-12-13');
    expect([a.current, a.d1_30, a.d60plus, a.total]).toEqual([200, 200, 200, 600]);
    const cb = customerBalances([{ id: 'c1', name: 'Nene' }, { id: 'c2', name: 'Dodong' }], list, '2026-12-13');
    expect(cb[0].customer.name).toBe('Dodong');
    expect(cb[1].balance).toBe(400);
  });
  it('numbers invoices and round-trips pay links', () => {
    expect(nextInvoiceNumber([inv('1', '2026-12-01', 1)], 'invoice')).toBe('INV-0002');
    expect(nextInvoiceNumber([], 'utang')).toBe('UT-0001');
    const d = { b: 'Inday Rosa’s Sari-Sari', n: 'INV-0001', a: 1250.5, d: '2026-12-31', c: 'Ñoño', i: [['Puto', 10, 8]] as [string, number, number][] };
    expect(decodePayLink(encodePayLink(d))).toEqual(d);
    expect(decodePayLink('garbage!!')).toBeNull();
  });
  it('writes link-free reminders in three languages', () => {
    for (const lang of ['en', 'tl', 'hil'] as const) {
      const t = reminderText(lang, { customer: 'Nene', business: 'Store', amount: 500, number: 'UT-0001', dueDate: '2026-12-01', overdue: true, payTo: 'GCash 0917 000 0000' });
      expect(t).toContain('UT-0001');
      expect(t).not.toMatch(/https?:|www\./);
    }
  });
});

describe('receipt parser', () => {
  const receipt = `PANAY WHOLESALE TRADING
123 Rizal St., Jaro, Iloilo City
VAT REG TIN: 123-456-789-000
SALES INVOICE No. 004512
Date: 12/05/2026  10:41 AM
Rice 25kg            1,350.00
Sugar 5kg              420.00
Coffee 3in1 x30        245.00
SUBTOTAL             2,015.00
VATable Sales        1,799.11
VAT 12%                215.89
TOTAL AMOUNT DUE     2,015.00
Cash                 2,100.00
Change                  85.00`;
  it('extracts the key fields', () => {
    const r = parseReceipt(receipt);
    expect(r.merchant).toBe('PANAY WHOLESALE TRADING');
    expect(r.date).toBe('2026-12-05');
    expect(r.total).toBe(2015);
    expect(r.vat).toBe(215.89);
    expect(r.tin).toBe('123-456-789-000');
    expect(r.receiptNo).toBe('004512');
    expect(r.category).toBe('Inventory / restock');
    expect(r.confidence).toBe(1);
  });
  it('handles amounts and dates in many formats', () => {
    expect(parseAmount('₱ 1,234.50')).toBe(1234.5);
    expect(parseAmount('P89')).toBe(89);
    expect(parseDate('Dec 5, 2026')).toBe('2026-12-05');
    expect(parseDate('5 December 2026')).toBe('2026-12-05');
    expect(parseDate('2026-12-05')).toBe('2026-12-05');
    expect(parseDate('25/12/26')).toBe('2026-12-25');
  });
  it('classifies utility bills', () => {
    expect(parseReceipt('MORE POWER\nBilling\nkWh used 210\nTotal Amount Due P2,480.55').category).toBe('Electricity');
  });
});

describe('tax', () => {
  const nonVat8: TaxSettings = { vatRegistered: false, incomeTaxOption: 'eight' };
  const sales = (month: string, amount: number): Entry => ({ id: month, date: `2026-${month}-10`, type: 'sale', amount, category: 'Sales', method: 'cash' });
  const entries = ['01', '02', '03', '04', '05', '06'].map((m) => sales(m, 60_000));
  it('uses the graduated table', () => {
    expect(graduatedTax(250_000)).toBe(0);
    expect(graduatedTax(400_000)).toBe(22_500);
    expect(graduatedTax(1_000_000)).toBe(152_500);
  });
  it('computes 8% cumulatively per quarter', () => {
    const q1 = computeQuarter(entries, nonVat8, [], 2026, 1);
    expect(q1.grossSales).toBe(180_000);
    expect(q1.incomeTaxDue).toBe(0); // under ₱250k exemption
    expect(q1.percentageTax).toBe(0); // 8% replaces percentage tax
    const q2 = computeQuarter(entries, nonVat8, [{ id: 'x', date: '2026-05-01', payor: 'Coop', income: 10000, taxWithheld: 100 }], 2026, 2);
    expect(q2.ytdIncomeTax).toBeCloseTo((360_000 - 250_000) * 0.08);
    expect(q2.incomeTaxDue).toBeCloseTo(8800 - 100);
  });
  it('charges percentage tax under graduated rates and VAT when registered', () => {
    expect(computeQuarter(entries, { vatRegistered: false, incomeTaxOption: 'osd' }, [], 2026, 1).percentageTax).toBeCloseTo(5400);
    const vat = computeQuarter(entries, { vatRegistered: true, incomeTaxOption: 'eight' }, [], 2026, 1);
    expect(vat.optionUsed).toBe('osd');
    expect(vat.outputVat).toBeCloseTo((180_000 * 12) / 112);
  });
  it('compares options and lists deadlines', () => {
    const c = compareOptions(720_000, 500_000);
    expect(c.eight).toBeCloseTo(37_600);
    expect(c.eight).toBeLessThan(c.osd);
    const next = upcomingDeadlines('2026-12-13', nonVat8);
    expect(next[0].date).toBe('2027-01-20');
    expect(next.some((d) => d.form === '2551Q')).toBe(false);
  });
});

describe('statements & inventory', () => {
  it('builds a profit & loss', () => {
    const e: Entry[] = [
      { id: '1', date: '2026-12-01', type: 'sale', amount: 10000, category: 'Store sales', method: 'cash' },
      { id: '2', date: '2026-12-02', type: 'expense', amount: 6000, category: 'Inventory / restock', method: 'cash' },
      { id: '3', date: '2026-12-03', type: 'expense', amount: 1000, category: 'Rent', method: 'cash' },
      { id: '4', date: '2026-12-04', type: 'expense', amount: 1500, category: 'Loan payment', method: 'bank' },
    ];
    const pl = profitLoss(e, '2026-12-01', '2026-12-31');
    expect([pl.grossProfit, pl.netIncome]).toEqual([4000, 3000]);
  });
  it('tracks stock and item profit', () => {
    const p: Product = { id: 'p1', name: 'Sardines', category: 'Canned', unit: 'can', cost: 20, price: 26, stock: 6, reorderLevel: 10 };
    expect(lowStock([p])).toHaveLength(1);
    const sales = [{ id: 's', time: new Date().toISOString(), method: 'cash' as const, items: [{ productId: 'p1', name: 'Sardines', qty: 14, price: 26, cost: 20 }] }];
    expect(itemPerformance(sales)[0].profit).toBe(84);
    expect(daysOfStock(p, sales)).toBeCloseTo(6);
  });
});

describe('receipt reader on blurry photos', () => {
  it('fixes letters read as digits without touching words', () => {
    expect(fixDigits('TOTAL 5I5.OO')).toBe('TOTAL 515.00');
    expect(fixDigits('SALES INVOICE No. 004512')).toBe('SALES INVOICE No. 004512');
    expect(fixDigits('Cash 1 000.00')).toBe('Cash 1000.00');
    expect(fixDigits('Total 268,00')).toBe('Total 268.00');
  });
  it('trusts the receipt’s own maths over one blurry digit', () => {
    const r = parseReceipt('PANAY WHOLESALE TRADING\nDate: 12/05/2026\nSUBTOTAL 1,791.50\nVATable Sales 1,599.55\nVAT 12% 191.95\nT0TAL AMOUNT DUE 1,791.58\nCASH 2,000.00\nCHANGE 208.50');
    expect(r.total).toBe(1791.5);
    expect(r.totalLabeled).toBe(true);
  });
  it('reads a total whose amount slipped to the next line', () => {
    expect(parseReceipt('JARO HARDWARE\nTOTAL AMOUNT DUE\n515.00\nCASH 1,000.00').total).toBe(515);
  });
  it('uses cash minus change when the total line is unreadable', () => {
    expect(parseReceipt('LA PAZ BATCHOY\nT#%L @#$ D%E\nCASH 500.00\nCHANGE 232.00').total).toBe(268);
  });
});
