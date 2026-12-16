import { describe, expect, it } from 'vitest';
import { analyzeMessage, breakdown, SCAM_SUMMARY } from '../scamDetector';

const RAFFLE = 'Congrats! Nanalo ka ng P75,000 sa anniversary raffle. Para ma-claim, magpadala ng P750 processing fee sa GCash 0998 111 2233 ngayon din.';

describe('scam message breakdown', () => {
  const r = analyzeMessage(RAFFLE, '09981112233');
  it('explains every red flag', () => {
    expect(r.findings.length).toBeGreaterThan(2);
    for (const f of r.findings) expect(f.why.length).toBeGreaterThan(20);
    expect(SCAM_SUMMARY[r.category].length).toBeGreaterThan(20);
  });
  it('marks the exact words in the message', () => {
    const prize = r.findings.find((f) => f.label.startsWith('Says you won'))!;
    const words = prize.spans.map(([a, b]) => RAFFLE.slice(a, b).toLowerCase());
    expect(words).toEqual(expect.arrayContaining(['congrats', 'nanalo', 'raffle']));
    expect(r.findings.find((f) => f.sender)?.sender).toBe('09981112233');
  });
  it('rebuilds the message exactly, with numbered marks', () => {
    const pieces = breakdown(RAFFLE, r.findings);
    expect(pieces.map((p) => p.text).join('')).toBe(RAFFLE);
    const marked = pieces.filter((p) => p.flag);
    expect(marked.length).toBeGreaterThan(3);
    expect(marked.every((p) => p.flag! >= 1 && p.flag! <= r.findings.length)).toBe(true);
  });
  it('marks a risky link', () => {
    const t = 'Your GCash will be suspended. Verify your account now: http://gcash-verify-account.xyz/login';
    const res = analyzeMessage(t);
    const link = res.findings.find((f) => f.category === 'Suspicious link');
    expect(link && t.slice(link.spans[0][0], link.spans[0][1])).toContain('gcash-verify-account.xyz');
  });
  it('leaves a normal message unmarked', () => {
    const t = 'Hi po, pick up ko po yung order bukas ng umaga. Salamat!';
    const res = analyzeMessage(t);
    expect(breakdown(t, res.findings).every((p) => !p.flag)).toBe(true);
  });
});
