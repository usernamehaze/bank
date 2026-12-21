import { describe, expect, it } from 'vitest';
import { channelOf, isVerified, maskContact, newCode } from '../verify';

describe('contact verification', () => {
  it('masks mobile numbers and emails', () => {
    expect(maskContact('09171234567')).toBe('0917•••4567');
    expect(maskContact('rosa@gmail.com')).toBe('ro•••@gmail.com');
    expect(maskContact('')).toBe('');
  });
  it('picks text or email', () => {
    expect(channelOf('09171234567')).toBe('sms');
    expect(channelOf('a@b.co')).toBe('email');
  });
  it('makes 6-digit codes', () => {
    for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^\d{6}$/);
  });
  it('is verified only for the same contact, within 30 days', () => {
    const at = new Date('2026-12-01T00:00:00Z').toISOString();
    const now = new Date('2026-12-21T00:00:00Z').getTime();
    expect(isVerified({ contact: '0917 123 4567', contactCheck: { contact: '+639171234567', channel: 'sms', at } }, now)).toBe(true);
    expect(isVerified({ contact: '09179999999', contactCheck: { contact: '09171234567', channel: 'sms', at } }, now)).toBe(false);
    expect(isVerified({ contact: '09171234567', contactCheck: { contact: '09171234567', channel: 'sms', at } }, now + 31 * 86_400_000)).toBe(false);
    expect(isVerified({ contact: '09171234567' }, now)).toBe(false);
  });
});
