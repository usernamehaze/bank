import { describe, expect, it } from 'vitest';
import { briefing, periodOf, respond } from '../buddy';
import { emptyState, seedState } from '../seed';
import { NUDGES, TOURS, nextNudge } from '../tours';

const today = '2026-12-14';
const demo = seedState(new Date(2026, 11, 14));
const empty = emptyState({ businessName: 'My Store', owner: 'New Owner' }, 'PH', new Date(2026, 11, 14));

describe('Centi, the money buddy', () => {
  it('proposes a sale from plain words, and does not record it by itself', () => {
    const r = respond(empty, 'sold 1,500 gcash', today);
    const add = r.actions?.find((a) => a.kind === 'add');
    expect(add && add.kind === 'add' && add.entry).toMatchObject({ type: 'sale', amount: 1500, method: 'ewallet', date: today });
    expect(empty.entries).toHaveLength(0);
  });

  it('understands Tagalog expenses and "kahapon"', () => {
    const r = respond(empty, 'gastos 300 pamasahe kahapon', today);
    const add = r.actions?.[0];
    expect(add?.kind).toBe('add');
    if (add?.kind === 'add') { expect(add.entry.type).toBe('expense'); expect(add.entry.amount).toBe(300); expect(add.entry.date).toBe('2026-12-13'); }
  });

  it('answers questions instead of recording them', () => {
    const r = respond(demo, 'how much did I sell this week?', today);
    expect(r.actions?.some((a) => a.kind === 'add')).toBeFalsy();
    expect(r.text).toMatch(/Sales this week/);
  });

  it('works out profit for a period', () => {
    const r = respond(demo, 'profit last month', today);
    expect(r.text).toMatch(/Profit last month/);
    expect(r.lines?.map((l) => l.label)).toEqual(['Sales', 'Expenses', 'Profit']);
  });

  it('lists who owes money and opens invoices', () => {
    const r = respond(demo, 'who owes me?', today);
    expect(r.actions?.[0]).toMatchObject({ kind: 'go', href: '#/invoices' });
  });

  it('offers undo of the last entry', () => {
    const r = respond(demo, 'undo', today);
    expect(r.actions?.[0]).toMatchObject({ kind: 'undo', entryId: demo.entries[demo.entries.length - 1].id });
  });

  it('starts tutorials and lists them all', () => {
    expect(respond(demo, 'teach me how to scan a receipt', today).actions?.[0]).toMatchObject({ kind: 'tour', tour: 'books' });
    expect(respond(demo, 'tutorials', today).actions).toHaveLength(Object.keys(TOURS).length);
  });

  it('greets an empty account with how to start', () => {
    expect(briefing(empty, today).text).toMatch(/books are empty/);
    expect(briefing(demo, today).lines?.[0].label).toBe('Sales today');
  });

  it('never crashes on odd input', () => {
    for (const q of ['', '???', '12', 'asdf qwer', 'open', 'low stock', 'credit score', 'tax', 'scam', 'bills due', 'budget', 'cash', 'recent']) {
      expect(() => respond(empty, q, today)).not.toThrow();
      expect(() => respond(demo, q, today)).not.toThrow();
    }
  });

  it('reads periods', () => {
    expect(periodOf('this week', today)).toMatchObject({ from: '2026-12-14', to: today });
    expect(periodOf('last month', today)).toMatchObject({ from: '2026-11-01', to: '2026-11-30' });
  });
});

describe('Tutorials and tips', () => {
  it('waits for the basics before any tip', () => {
    expect(nextNudge(demo)).toBeUndefined();
    const ready = { ...demo, ui: { ...demo.ui, tour: { basics: 'done' as const } } };
    expect(nextNudge(ready)?.id).toBe('first-record');
  });

  it('shows nothing to an empty account until it has records', () => {
    expect(nextNudge({ ...empty, ui: { ...empty.ui, tour: { basics: 'done' } } })).toBeUndefined();
  });

  it('skips tips already seen or switched off', () => {
    const seen = NUDGES.map((n) => `nudge:${n.id}`);
    expect(nextNudge({ ...demo, ui: { ...demo.ui, tour: { basics: 'done', seen } } })).toBeUndefined();
    expect(nextNudge({ ...demo, ui: { ...demo.ui, tour: { basics: 'done', off: true } } })).toBeUndefined();
  });

  it('every tour has steps', () => {
    for (const t of Object.values(TOURS)) expect(t.steps.length).toBeGreaterThan(0);
  });
});
