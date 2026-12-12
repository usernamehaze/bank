import { checkLogin, checkTransfer, haversineKm } from '../monitors';
import type { LoginEvent, Transfer } from '../types';

const ILOILO = { city: 'Iloilo City', lat: 10.72, lon: 122.56 };
const MANILA = { city: 'Manila', lat: 14.6, lon: 120.98 };
const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 4, 0) + min * 60000).toISOString();
const tx = (id: string, min: number, amount: number, recipient = 'Supplier A'): Transfer => ({ id, time: at(min), amount, recipient, channel: 'InstaPay' });

describe('checkTransfer', () => {
  const history = [tx('a', -3000, 2000), tx('b', -2000, 2500), tx('c', -1000, 1800)];
  it('passes normal transfers', () => {
    expect(checkTransfer(tx('d', 0, 2200), { history, balanceBefore: 50000 })).toEqual([]);
  });
  it('flags spikes, new recipients and draining', () => {
    const rules = checkTransfer(tx('d', 0, 45000, 'Unknown Person'), { history, balanceBefore: 50000 }).map((d) => d.rule);
    expect(rules).toEqual(expect.arrayContaining(['amount-spike', 'new-recipient', 'account-drain']));
  });
  it('flags rapid-fire transfers', () => {
    const h = [...history, tx('x', -5, 1000), tx('y', -2, 1000)];
    expect(checkTransfer(tx('z', 0, 1000), { history: h, balanceBefore: 50000 }).map((d) => d.rule)).toContain('rapid-fire');
  });
  it('flags transfers soon after a credential change', () => {
    const r = checkTransfer(tx('d', 0, 4000), { history, balanceBefore: 50000, lastCredentialChange: at(-20) });
    expect(r.map((d) => d.rule)).toContain('post-credential-change');
  });
});

describe('checkLogin', () => {
  const ev = (id: string, min: number, success: boolean, device = 'Phone A', location = ILOILO): LoginEvent => ({ id, time: at(min), success, device, location });
  it('detects brute force on the 5th failure', () => {
    const h = [1, 2, 3, 4].map((i) => ev('f' + i, i, false, 'Bot'));
    expect(checkLogin(ev('f5', 5, false, 'Bot'), h, ['Phone A']).map((d) => d.rule)).toContain('brute-force');
  });
  it('detects new device and impossible travel', () => {
    const h = [ev('ok', 0, true)];
    const rules = checkLogin(ev('n', 20, true, 'Windows PC', MANILA), h, ['Phone A']).map((d) => d.rule);
    expect(rules).toEqual(expect.arrayContaining(['new-device', 'impossible-travel']));
  });
  it('allows a normal login', () => {
    expect(checkLogin(ev('n', 600, true), [ev('ok', 0, true)], ['Phone A'])).toEqual([]);
  });
  it('computes distances', () => {
    expect(Math.round(haversineKm(ILOILO, MANILA))).toBeGreaterThan(400);
  });
});
