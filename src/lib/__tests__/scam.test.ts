import { analyzeMessage } from '../scamDetector';
import { checkUrl, extractUrls } from '../urlChecker';

describe('checkUrl', () => {
  it('treats official domains as safe', () => {
    expect(checkUrl('https://www.bdo.com.ph/personal').level).toBe('safe');
    expect(checkUrl('https://new.gcash.com').official).toBe(true);
    expect(checkUrl('https://www.bir.gov.ph').official).toBe(true);
  });
  it('flags brand look-alikes', () => {
    const r = checkUrl('http://gcash-verify-account.xyz/login');
    expect(r.level).toBe('dangerous');
    expect(r.findings.some((f) => f.label.includes('GCASH'))).toBe(true);
  });
  it('flags digit swaps and typos of brands', () => {
    expect(checkUrl('https://bd0-online.com/secure').level).toBe('dangerous');
    expect(checkUrl('https://landbnk.com/update').level).not.toBe('safe');
  });
  it('flags shorteners and raw IPs', () => {
    expect(checkUrl('bit.ly/3abcXYZ').level).not.toBe('safe');
    expect(checkUrl('http://192.168.4.20/verify').level).toBe('dangerous');
  });
  it('leaves ordinary sites alone', () => {
    expect(checkUrl('https://www.wikipedia.org/wiki/Iloilo').level).toBe('safe');
  });
  it('extracts urls from text', () => {
    expect(extractUrls('Click bit.ly/abc or https://x.com/y.').sort()).toEqual(['bit.ly/abc', 'https://x.com/y']);
  });
});

describe('analyzeMessage', () => {
  it('detects OTP phishing with account threat', () => {
    const r = analyzeMessage('Your GCash account will be suspended within 24 hours. Verify your account at gcash-ph.top/verify and enter your OTP.');
    expect(r.level).toBe('dangerous');
    expect(r.category).toBe('Credential phishing');
  });
  it('names the scam type rather than just the link', () => {
    const r = analyzeMessage('GCash: Your account will be SUSPENDED in 24 hours. Verify now at gcash-verify-ph.top/login and enter your OTP.');
    expect(r.category).toBe('Credential phishing');
    expect(r.findings.some((f) => f.label.includes('urgency'))).toBe(true);
  });
  it('detects Tagalog prize scam', () => {
    const r = analyzeMessage('Congrats! Nanalo ka ng P50,000 sa raffle. Magpadala ng P500 processing fee sa GCash para ma-claim.');
    expect(r.level).toBe('dangerous');
  });
  it('detects family emergency scam', () => {
    const r = analyzeMessage('Ma, bago kong number to. Naaksidente ako, padala ka 5k ngayon din pls');
    expect(r.level).toBe('dangerous');
    expect(r.category).toBe('Family emergency scam');
  });
  it('detects task scams', () => {
    const r = analyzeMessage('HIRING! Earn P3000 per day, simple tasks lang. Like and subscribe sa YouTube. No experience needed.');
    expect(r.category).toBe('Fake job / task scam');
    expect(r.level).not.toBe('safe');
  });
  it('flags company messages from personal numbers', () => {
    const r = analyzeMessage('BDO: your card is blocked, call us now', '09171234567');
    expect(r.findings.some((f) => f.label.includes('personal mobile'))).toBe(true);
  });
  it('does not flag normal messages', () => {
    expect(analyzeMessage('Hi Inday, see you at the palengke tomorrow at 7am. Dala ka sang bugas.').level).toBe('safe');
    expect(analyzeMessage('Your order #1234 from the bakery is ready for pickup.').level).toBe('safe');
  });
});
