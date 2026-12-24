import {
  Children, cloneElement, isValidElement, useEffect, useLayoutEffect, useRef, useState,
  type ElementType, type MouseEvent, type ReactElement, type ReactNode,
} from 'react';

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------
   Rolling numbers: every digit rolls to its new value, like a meter.
   The real digits stay in the page as text (screen readers, copy, tests);
   the rolling strip is drawn on top by CSS only.
   --------------------------------------------------------------- */
function RollDigit({ d, delay }: { d: number; delay: number }) {
  // A new column starts at 0 and rolls up to its digit.
  const [shown, setShown] = useState(() => (still() ? d : 0));
  useEffect(() => {
    if (still()) { setShown(d); return; }
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(d)));
    return () => cancelAnimationFrame(r);
  }, [d]);
  return <span className="roll-col" style={{ ['--d' as string]: shown, ['--delay' as string]: `${delay}ms` }}><span className="roll-real">{d}</span></span>;
}

export function RollingNumber({ value, format, className = '' }: { value: number; format: (n: number) => string; className?: string }) {
  const text = format(value);
  const chars = text.split('');
  const n = chars.length;
  return (
    <span className={`roll ${className}`}>
      {chars.map((c, i) => {
        const fromRight = n - i; // keys from the right, so ones stay ones when the number grows
        return /\d/.test(c)
          ? <RollDigit key={`d${fromRight}`} d={Number(c)} delay={Math.min(fromRight, 8) * 45} />
          : <span key={`s${fromRight}`} className="roll-sym">{c}</span>;
      })}
    </span>
  );
}

/* ---------------------------------------------------------------
   Morph button: label → shrinks into a spinner → checkmark → label again.
   onAction returns false (or throws) when it did not go through: the button
   shakes and goes back to its label instead of showing a check.
   --------------------------------------------------------------- */
type Phase = 'idle' | 'busy' | 'done' | 'fail';
export function MorphButton({ children, onAction, onDone, className = '', disabled, doneLabel, ariaLabel }: {
  children: ReactNode; onAction: () => unknown | Promise<unknown>; onDone?: () => void; className?: string; disabled?: boolean; doneLabel?: string; ariaLabel?: string;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const ref = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const click = async (e: MouseEvent<HTMLButtonElement>) => {
    if (phase !== 'idle') return;
    const form = e.currentTarget.form;
    if (form && !form.reportValidity()) return;
    const el = ref.current!;
    const w = el.offsetWidth, h = el.offsetHeight;
    const quiet = still();
    if (!quiet) { el.style.width = `${w}px`; void el.offsetWidth; el.style.width = `${h}px`; }
    setPhase('busy');
    const started = Date.now();
    let ok = true;
    try { ok = (await onAction()) !== false; } catch { ok = false; }
    if (!quiet) await wait(Math.max(0, 650 - (Date.now() - started)));
    if (!alive.current) return;
    if (!ok) {
      setPhase('fail');
      el.style.width = `${w}px`;
      await wait(quiet ? 0 : 450);
    } else {
      setPhase('done');
      await wait(quiet ? 400 : 900);
      if (!alive.current) return;
      onDone?.();
      if (!alive.current) return;
      el.style.width = `${w}px`;
      setPhase('idle');
      await wait(quiet ? 0 : 420);
    }
    if (!alive.current) return;
    el.style.width = '';
    setPhase('idle');
  };

  return (
    <button ref={ref} type="button" className={`btn morph ${phase} ${className}`} disabled={disabled} onClick={click}
      aria-busy={phase === 'busy'} aria-label={phase === 'done' ? (doneLabel ?? 'Done') : ariaLabel}>
      <span className="morph-label">{children}</span>
      <svg className="morph-spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg>
      <svg className="morph-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
      <span className="sr-only" aria-live="polite">{phase === 'busy' ? 'Working…' : phase === 'done' ? (doneLabel ?? 'Done') : ''}</span>
    </button>
  );
}

/* ---------------------------------------------------------------
   Layout animation for lists: new rows fade in where they belong,
   removed rows fade out, and every other row slides to its new place.
   Children must be plain elements (li, tr, div) with keys.
   --------------------------------------------------------------- */
type Ghost = { key: string; el: ReactElement; index: number };
export function FlipList({ as: Tag = 'ul', className, children }: { as?: ElementType; className?: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  const pos = useRef<Map<string, number> | null>(null);
  const last = useRef<{ keys: string[]; els: Map<string, ReactElement> }>({ keys: [], els: new Map() });
  const [ghosts, setGhosts] = useState<Ghost[]>([]);

  const current = Children.toArray(children).filter(isValidElement) as ReactElement[];
  const keys = current.map((c) => String(c.key));
  const live = new Set(keys);
  const ghostsNow = ghosts.filter((g) => !live.has(g.key));
  const merged = current.map((c) => cloneElement(c as ReactElement<Record<string, unknown>>, { 'data-flip': String(c.key) }));
  ghostsNow.forEach((g) => merged.splice(Math.min(g.index, merged.length), 0, cloneElement(g.el as ReactElement<Record<string, unknown>>, { 'data-flip': g.key, 'data-leaving': '1', key: g.key })));

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const gone = last.current.keys.filter((k) => !live.has(k) && !ghosts.some((g) => g.key === k));
    const prevEls = last.current.els;
    last.current = { keys, els: new Map(current.map((c) => [String(c.key), c])) };
    if (gone.length && !still() && pos.current) {
      const prevKeys = [...prevEls.keys()];
      setGhosts((g) => [...g.filter((x) => !live.has(x.key)), ...gone.map((k) => ({ key: k, el: prevEls.get(k)!, index: prevKeys.indexOf(k) }))]);
      return; // the next render shows them leaving
    }
    const first = pos.current === null;
    const next = new Map<string, number>();
    const ease = 'cubic-bezier(.2,.9,.3,1)';
    el.querySelectorAll<HTMLElement>(':scope > [data-flip]').forEach((node) => {
      const k = node.dataset.flip!;
      const top = node.offsetTop;
      next.set(k, top);
      if (first || still()) return;
      if (node.dataset.leaving) {
        if (node.dataset.going) return;
        node.dataset.going = '1';
        node.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(28px) scale(0.97)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' })
          .finished.then(() => setGhosts((g) => g.filter((x) => x.key !== k)), () => {});
        return;
      }
      const was = pos.current!.get(k);
      if (was === undefined) {
        node.animate([
          { opacity: 0, transform: 'translateY(-10px) scale(0.97)', background: 'color-mix(in srgb, var(--gold) 22%, transparent)' },
          { opacity: 1, transform: 'none', offset: 0.45 },
          { opacity: 1, transform: 'none', background: 'transparent' },
        ], { duration: 1100, easing: ease });
      } else if (was !== top) {
        node.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], { duration: 420, easing: ease });
      }
    });
    pos.current = next;
  });

  return <Tag ref={box} className={`flip-list ${className ?? ''}`}>{merged}</Tag>;
}
