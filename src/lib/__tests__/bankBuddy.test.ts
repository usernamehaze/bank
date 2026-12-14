import { describe, expect, it } from 'vitest';
import { seedBank } from '../bank';
import { bankBriefing, bankRespond } from '../bankBuddy';
import { BANK_NUDGES, BANK_TOURS } from '../bankTours';
import { pickNudge } from '../tours';

const T = '2026-12-14';
const bank = seedBank(T);
const v = { bank, loans: bank.loans, borrowers: bank.borrowers };

describe('bank Centi', () => {
  it('greets with the portfolio', () => {
    const r = bankBriefing(v, T);
    expect(r.lines?.some((l) => l.label === 'PAR 30')).toBe(true);
  });
  it('greets an empty book kindly', () => {
    const r = bankBriefing({ ...v, loans: [], borrowers: [] }, T);
    expect(r.text).toMatch(/empty/);
  });
  it('lists applications with a suggestion', () => {
    const r = bankRespond(v, 'applications to review', T);
    expect(r.actions?.[0]).toMatchObject({ kind: 'go', href: '#/bank/applications' });
  });
  it('answers who is late, due this week, warnings and scams', () => {
    for (const q of ['who is late?', 'due this week', 'early warnings', 'scams on members', 'how is the portfolio?']) {
      expect(bankRespond(v, q, T).text.length).toBeGreaterThan(10);
    }
  });
  it('finds a borrower by first name', () => {
    const b = bank.borrowers[0];
    const r = bankRespond(v, `tell me about ${b.name.split(' ')[0]}`, T);
    expect(r.actions?.[0]).toMatchObject({ kind: 'go', href: `#/bank/borrowers?b=${encodeURIComponent(b.id)}` });
  });
  it('offers bank tutorials', () => {
    expect(bankRespond(v, 'tutorials', T).actions?.length).toBe(Object.keys(BANK_TOURS).length);
    expect(bankRespond(v, 'teach me collections', T).actions?.[0]).toMatchObject({ kind: 'tour', tour: 'collections' });
    expect(bankRespond(v, 'open warnings', T).actions?.[0]).toMatchObject({ href: '#/bank/warnings' });
  });
  it('picks a tip only once', () => {
    expect(pickNudge(BANK_NUDGES, v, {})).toBeUndefined(); // not before the basics
    const n = pickNudge(BANK_NUDGES, v, { basics: 'done' });
    expect(n).toBeDefined();
    expect(pickNudge(BANK_NUDGES, v, { basics: 'done', seen: [`nudge:${n!.id}`] })?.id).not.toBe(n!.id);
  });
});
