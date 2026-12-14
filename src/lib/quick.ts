import type { Entry, PayMethod } from './types';
import { EXPENSE_CATS, SALE_CATS } from './categories';

/** Quick-entry parser: "sale 1500 gcash" / "expense 800 transport". */
export function parseQuick(text: string): Partial<Entry> | null {
  const t = text.toLowerCase();
  const amount = Number((t.match(/(\d[\d,]*(\.\d+)?)/)?.[1] ?? '').replace(/,/g, ''));
  if (!amount) return null;
  const type: Entry['type'] = /\b(expense|gastos|bayad|bili|binili|paid|gasto|galastos)\b/.test(t) ? 'expense' : 'sale';
  const method: PayMethod = /\b(gcash|maya|ewallet|e-wallet|qr)\b/.test(t) ? 'ewallet' : /\b(bank|instapay|pesonet|transfer)\b/.test(t) ? 'bank' : 'cash';
  const cats = type === 'sale' ? SALE_CATS : EXPENSE_CATS;
  const category = cats.find((c) => c.toLowerCase().split(/[ /]+/).some((w) => w.length > 3 && t.includes(w))) ?? cats[0];
  return { amount, type, method, category };
}

