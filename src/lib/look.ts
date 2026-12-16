/**
 * How the app looks on this device: an accent theme and how the menu sits (full sidebar, icon rail or a floating
 * dock). Dark or light stays with useTheme. Saved per device, shared by the business app and the bank workspace.
 *
 * The whole palette is mixed from three colours (see styles.css), so a theme only swaps the accent (--gold) and
 * tints the near-black with it. Every accent keeps black text readable on it (contrast 6:1 or better).
 */
import { useEffect, useState } from 'react';

export interface Accent { id: string; name: string; note: string; color: string; /** accent as text on white, when the usual mix is too light */ text?: string }

export const ACCENTS: Accent[] = [
  { id: 'ginto', name: 'Ginto', note: 'Centimo gold', color: '#d4af37' },
  { id: 'dagat', name: 'Dagat', note: 'Deep sea blue', color: '#5b8cff' },
  { id: 'pandan', name: 'Pandan', note: 'Leaf green', color: '#34c27a' },
  { id: 'gumamela', name: 'Gumamela', note: 'Hibiscus pink', color: '#f2547d' },
  { id: 'mangga', name: 'Mangga', note: 'Ripe mango', color: '#ff8f3f' },
  { id: 'ube', name: 'Ube', note: 'Violet', color: '#a07cff' },
  { id: 'langit', name: 'Langit', note: 'Sky blue', color: '#3cc3f0' },
  { id: 'lumot', name: 'Lumot', note: 'Sea-moss teal', color: '#2ec4b6' },
  { id: 'kalamansi', name: 'Kalamansi', note: 'Lime green', color: '#a6d63a', text: '#587022' },
  { id: 'perlas', name: 'Perlas', note: 'Pearl and ink', color: '#c9cdd6', text: '#5a5c60' },
];

export type NavMode = 'sidebar' | 'rail' | 'dock';
export const NAV_MODES: { id: NavMode; label: string; hint: string }[] = [
  { id: 'sidebar', label: 'Sidebar', hint: 'Full menu on the left' },
  { id: 'rail', label: 'Collapsed', hint: 'Icons only' },
  { id: 'dock', label: 'Floating dock', hint: 'A bar at the bottom' },
];

export interface Look { accent: string; nav: NavMode }
const KEY = 'centimo.look';
const EVT = 'centimo:look';
const DEFAULT: Look = { accent: 'ginto', nav: 'sidebar' };

export function loadLook(): Look {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v === 'object') {
      return { accent: ACCENTS.some((a) => a.id === v.accent) ? v.accent : DEFAULT.accent, nav: NAV_MODES.some((n) => n.id === v.nav) ? v.nav : DEFAULT.nav };
    }
  } catch { /* fall through */ }
  return DEFAULT;
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => '#' + hex(a).map((x, i) => Math.round(x * t + hex(b)[i] * (1 - t)).toString(16).padStart(2, '0')).join('');

export function applyLook(look: Look = loadLook()) {
  const a = ACCENTS.find((x) => x.id === look.accent) ?? ACCENTS[0];
  const root = document.documentElement.style;
  if (a.id === 'ginto') {
    // Centimo's own palette, exactly as styles.css defines it
    root.removeProperty('--gold'); root.removeProperty('--black'); root.removeProperty('--gold-text');
  } else {
    root.setProperty('--gold', a.color);
    root.setProperty('--black', mix(a.color, '#0a0a0a', 0.1));
    if (a.text) root.setProperty('--gold-text', a.text); else root.removeProperty('--gold-text');
  }
  document.documentElement.dataset.accent = a.id;
  document.documentElement.dataset.nav = look.nav;
  // the browser bar matches the near-black
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', a.id === 'ginto' ? '#0a0a0a' : mix(a.color, '#0a0a0a', 0.1));
}

export function saveLook(next: Look) {
  localStorage.setItem(KEY, JSON.stringify(next));
  applyLook(next);
  window.dispatchEvent(new CustomEvent(EVT));
}

/** The look, kept in step across every component that shows or changes it. */
export function useLook(): [Look, (patch: Partial<Look>) => void] {
  const [look, setLook] = useState(loadLook);
  useEffect(() => {
    const on = () => setLook(loadLook());
    window.addEventListener(EVT, on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('storage', on); };
  }, []);
  return [look, (patch) => saveLook({ ...loadLook(), ...patch })];
}
