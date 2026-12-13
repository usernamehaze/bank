import type { Budget, Entry } from './types';

export interface BudgetStatus { budget: Budget; spent: number; pct: number; left: number; state: 'ok' | 'near' | 'over' }

/** Spending against each monthly budget for the month of `today`. */
export function budgetStatus(budgets: Budget[], entries: Entry[], today: string): BudgetStatus[] {
  const month = today.slice(0, 7);
  return budgets.map((b) => {
    const spent = entries.filter((e) => e.type === 'expense' && e.category === b.category && e.date.startsWith(month)).reduce((a, e) => a + e.amount, 0);
    const pct = b.limit > 0 ? spent / b.limit : 0;
    return { budget: b, spent, pct, left: b.limit - spent, state: pct >= 1 ? 'over' : pct >= 0.8 ? 'near' : 'ok' };
  });
}

export interface Insight { id: string; title: string; detail: string; tone: 'good' | 'warn' | 'info' }

const prevMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/** Plain-language observations about spending this month, comparing the same days of last month. */
export function spendingInsights(entries: Entry[], today: string, fmt: (n: number) => string): { insights: Insight[]; daily: number; projected: number; byCategory: { category: string; now: number; before: number }[] } {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const prev = prevMonth(month);
  const daysInMonth = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const exp = entries.filter((e) => e.type === 'expense');
  const now = exp.filter((e) => e.date.startsWith(month));
  const before = exp.filter((e) => e.date.startsWith(prev) && Number(e.date.slice(8, 10)) <= day);
  const sum = (xs: Entry[]) => xs.reduce((a, e) => a + e.amount, 0);
  const cats = [...new Set([...now, ...before].map((e) => e.category))];
  const byCategory = cats.map((c) => ({ category: c, now: sum(now.filter((e) => e.category === c)), before: sum(before.filter((e) => e.category === c)) })).sort((a, b) => b.now - a.now);
  const total = sum(now), totalBefore = sum(before);
  const daily = day > 0 ? total / day : 0;
  const projected = daily * daysInMonth;
  const insights: Insight[] = [];
  if (totalBefore > 0) {
    const ch = (total - totalBefore) / totalBefore;
    insights.push({ id: 'total', title: ch > 0.05 ? `Spending is up ${Math.round(ch * 100)}%` : ch < -0.05 ? `Spending is down ${Math.round(-ch * 100)}%` : 'Spending is steady', detail: `${fmt(total)} so far vs ${fmt(totalBefore)} by this day last month.`, tone: ch > 0.05 ? 'warn' : 'good' });
  }
  const jump = byCategory.filter((c) => c.before > 0 && c.now > c.before * 1.25 && c.now - c.before > 200).sort((a, b) => b.now - b.before - (a.now - a.before))[0];
  if (jump) insights.push({ id: 'jump', title: `${jump.category} is higher than usual`, detail: `${fmt(jump.now)} this month vs ${fmt(jump.before)} by this day last month.`, tone: 'warn' });
  if (byCategory[0] && total > 0) insights.push({ id: 'top', title: `Biggest cost: ${byCategory[0].category}`, detail: `${Math.round((byCategory[0].now / total) * 100)}% of everything you spent this month.`, tone: 'info' });
  if (total > 0) insights.push({ id: 'pace', title: `On pace for ${fmt(projected)} this month`, detail: `You spend about ${fmt(daily)} a day.`, tone: 'info' });
  return { insights, daily, projected, byCategory };
}
