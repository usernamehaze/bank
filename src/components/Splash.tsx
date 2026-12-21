import { useEffect, useState } from 'react';
import Waves from './Waves';

const KEY = 'centimo.splash';
const WORD = 'Centimo';

/** Should the brand intro play now? Once per visit, never for people who asked for less motion. `?intro` in the address forces it. */
export function wantSplash(): boolean {
  if (/[?&]intro\b/.test(window.location.hash)) return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem(KEY); } catch { return false; }
}

/**
 * Brand intro, about 2.6 s: the two coin halves meet, the coin flips and shines, "Centimo" rises letter by letter,
 * then gold waves sweep up and the whole thing lifts away to show the page. It never blocks taps.
 */
export default function Splash() {
  const [on, setOn] = useState(wantSplash);
  useEffect(() => {
    if (!on) return;
    try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ }
    const t = window.setTimeout(() => setOn(false), 2700);
    return () => clearTimeout(t);
  }, [on]);
  if (!on) return null;
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-glow" />
      <div className="splash-brand">
        <div className="splash-coin">
          <svg viewBox="0 0 100 100" width="96" height="96">
            <defs>
              <clipPath id="sp-c"><path d="M56.24 15 L36.96 92.32 A40 40 0 0 1 56.24 15 Z" /><path d="M43.76 85.01 L63.04 7.68 A40 40 0 0 1 43.76 85.01 Z" /></clipPath>
              <linearGradient id="sp-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ecd06a" /><stop offset="1" stopColor="#b8932a" /></linearGradient>
            </defs>
            <path className="sp-l" d="M56.24 15 L36.96 92.32 A40 40 0 0 1 56.24 15 Z" fill="url(#sp-g)" />
            <path className="sp-r" d="M43.76 85.01 L63.04 7.68 A40 40 0 0 1 43.76 85.01 Z" fill="url(#sp-g)" />
            <g clipPath="url(#sp-c)"><g transform="rotate(14 50 50)"><rect className="sp-shine" x="30" y="-20" width="14" height="140" fill="#fff" opacity=".6" /></g></g>
          </svg>
          <i className="splash-ring" />
        </div>
        <div className="splash-word">{WORD.split('').map((ch, i) => <span key={i} style={{ animationDelay: `${0.85 + i * 0.05}s` }}>{ch}</span>)}</div>
        <small className="splash-tag">Every centimo counts</small>
      </div>
      <Waves className="splash-waves" id="sp" shape={1} />
    </div>
  );
}
