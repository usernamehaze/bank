import { makeBackup, openBackup, parseBackup } from '../backup';

describe('backup and restore', () => {
  it('round-trips data with the right PIN and refuses a wrong one', async () => {
    const data = { profile: { businessName: 'Tindahan ni Rosa' }, entries: [{ id: 'e1', amount: 250 }] };
    const f = await makeBackup('business', data, '4826', 'Tindahan ni Rosa · Rosa');
    expect(JSON.stringify(f)).not.toContain('Tindahan ni Rosa"}'); // body is encrypted
    const back = parseBackup(JSON.stringify(f));
    expect(await openBackup(back, '4826')).toEqual(data);
    expect(await openBackup(back, '1111')).toBeNull();
  });
  it('rejects files that are not backups', () => {
    expect(() => parseBackup('hello')).toThrow(/isn't a Centimo backup/);
    expect(() => parseBackup(JSON.stringify({ app: 'other' }))).toThrow(/isn't a Centimo backup/);
  });
});
