import { useEffect, useState } from 'react';

/** Labels for the collapsed icon rail: a small bubble beside the icon you point at or tab to. */
export function RailTips() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const show = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('.shell.collapsed .sidebar [data-tip]') as HTMLElement | null;
      if (!el) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip!, x: r.right + 10, y: r.top + r.height / 2 });
    };
    const hide = () => setTip(null);
    document.addEventListener('mouseover', show);
    document.addEventListener('focusin', show);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('hashchange', hide);
    return () => { document.removeEventListener('mouseover', show); document.removeEventListener('focusin', show); window.removeEventListener('scroll', hide, true); window.removeEventListener('hashchange', hide); };
  }, []);
  return tip ? <div className="rail-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div> : null;
}
