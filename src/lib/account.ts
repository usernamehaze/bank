/** Local sign-in: the PIN is salted and hashed with SHA-256; only the hash is kept on the device. */
export const makeSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPin(pin: string, salt?: string, hash?: string): Promise<boolean> {
  if (!salt || !hash) return false;
  return (await hashPin(pin, salt)) === hash;
}

/** PINs must be 4–6 digits and not trivially guessable. */
export function pinProblem(pin: string): string | null {
  if (!/^\d{4,6}$/.test(pin)) return 'Use 4 to 6 digits.';
  if (/^(\d)\1+$/.test(pin)) return 'Avoid repeating the same digit.';
  const asc = '0123456789012345', desc = '9876543210987654';
  if (asc.includes(pin) || desc.includes(pin)) return 'Avoid simple sequences like 1234.';
  return null;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
