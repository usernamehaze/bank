import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * The sidebar's sliding highlight. The edge in the direction of travel moves first and the other edge
 * catches up, so the pill stretches toward the new page and then settles (like a clip-path slide).
 */
export function usePill(navRef: RefObject<HTMLElement>, pillRef: RefObject<HTMLSpanElement>, deps: unknown[]) {
  const last = useRef<{ top: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const nav = navRef.current, pill = pillRef.current;
    if (!nav || !pill) return;
    const place = (animate: boolean) => {
      const target = nav.querySelector<HTMLElement>('a.active:not([data-bm])') ?? nav.querySelector<HTMLElement>('.nav-toggle.here');
      if (!target) { pill.style.opacity = '0'; last.current = null; return; }
      const n = nav.getBoundingClientRect(), r = target.getBoundingClientRect();
      const top = r.top - n.top + nav.scrollTop, height = r.height;
      pill.style.opacity = '1';
      pill.style.left = `${r.left - n.left}px`;
      pill.style.width = `${r.width}px`;
      pill.style.top = `${top}px`;
      pill.style.height = `${height}px`;
      const from = last.current;
      last.current = { top, height };
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!animate || !from || reduce || !pill.animate || (from.top === top && from.height === height)) return;
      const down = top > from.top;
      const mid = down ? { top: from.top, height: top + height - from.top } : { top, height: from.top + from.height - top };
      pill.animate([
        { top: `${from.top}px`, height: `${from.height}px` },
        { top: `${mid.top}px`, height: `${mid.height}px`, offset: 0.45 },
        { top: `${top}px`, height: `${height}px` },
      ], { duration: Math.min(520, 260 + Math.abs(top - from.top) * 0.6), easing: 'cubic-bezier(.65,0,.35,1)' });
    };
    place(true);
    // Groups open with a short animation; measure again once they settle.
    const t = window.setTimeout(() => place(false), 260);
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    return () => { clearTimeout(t); window.removeEventListener('resize', onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

