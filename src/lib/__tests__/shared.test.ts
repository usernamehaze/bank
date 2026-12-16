import { sharedFromParams } from '../shared';

describe('messages shared from the phone', () => {
  it('takes a shared text', () => {
    expect(sharedFromParams(new URLSearchParams('text=Congrats!%20Nanalo%20ka'))).toEqual({ text: 'Congrats! Nanalo ka', sender: '' });
  });
  it('keeps an email subject with its body', () => {
    const m = sharedFromParams(new URLSearchParams({ title: 'Account suspended', text: 'Verify now at bdo-secure.top' }));
    expect(m?.text).toBe('Subject: Account suspended\n\nVerify now at bdo-secure.top');
  });
  it('adds a shared link that is not in the text', () => {
    const m = sharedFromParams(new URLSearchParams({ text: 'Check this', url: 'http://gcash-verify.top' }));
    expect(m?.text).toContain('http://gcash-verify.top');
  });
  it('ignores a normal visit', () => {
    expect(sharedFromParams(new URLSearchParams(''))).toBeNull();
  });
});
