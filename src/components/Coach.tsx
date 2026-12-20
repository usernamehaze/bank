import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sharedQuiet } from '../lib/shared';
import { X } from 'lucide-react';
import { useStore } from '../lib/store';
import { TOURS, nextNudge, tourOf, type Tour, type TourProgress } from '../lib/tours';
import { Mascot } from './Mascot';

/** Start a tutorial from anywhere (Centi's chat, settings…). */
export const startTour = (tour: string) => window.dispatchEvent(new CustomEvent('centi:tour', { detail: tour }));

const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };

function findTarget(target?: string): HTMLElement | null {
  if (!target) return null;
  for (const raw of target.split(',').map((x) => x.trim()).filter(Boolean)) {
    if (raw.startsWith('card:')) {
      const words = raw.slice(5).toLowerCase();
      const card = [...document.querySelectorAll<HTMLElement>('.content .card')].find((c) => visible(c) && (c.querySelector('.card-head h3, h3')?.textContent ?? '').toLowerCase().includes(words));
      if (card) return card;
      continue;
    }
    const el = [...document.querySelectorAll<HTMLElement>(raw)].find(visible);
    if (el) return el;
  }
  return null;
}

const pathOf = (href: string) => href.replace(/^#\//, '').split('?')[0];
const businessRoute = () => pathOf(window.location.hash) || 'dashboard';

/** The business app's tutorials, saved with the business's data. */
export function BusinessCoach() {
  const { state, update } = useStore();
  return (
    <Coach
      tours={TOURS}
      progress={tourOf(state)}
      setProgress={(fn) => update((s) => ({ ...s, ui: { ...s.ui, tour: fn(s.ui.tour ?? {}) } }))}
      nudge={nextNudge(state)}
      routeKey={businessRoute}
      storageKey="centi.nudged"
    />
  );
}

export interface CoachProps {
  tours: Record<string, Tour>;
  progress: TourProgress;
  setProgress: (fn: (p: TourProgress) => TourProgress) => void;
  /** The tip Centi would like to show next, if any. */
  nudge?: { id: string; tour: string; text: string };
  /** The current page, matched against each tour's `route`. */
  routeKey: () => string;
  /** sessionStorage key: one "did you know" per visit, so tips come now and then. */
  storageKey: string;
}

/**
 * Tutorials and tips. Runs the basics once after the first sign-in, offers a feature's tour the first time
 * that page is opened, and now and then suggests the next connected feature.
 */
export function Coach({ tours, progress: prog, setProgress, nudge: candidateNudge, routeKey, storageKey: NUDGE_KEY }: CoachProps) {
  const [run, setRun] = useState<{ id: string; i: number } | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [cardH0, setCardH0] = useState(210);
  const [route, setRoute] = useState(routeKey);
  const [hidden, setHidden] = useState<string[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);

  const mark = useCallback((key: string, extra: Partial<TourProgress> = {}) => setProgress((t) => ({ ...t, ...extra, seen: [...new Set([...(t.seen ?? []), key])] })), [setProgress]);

  // Basics on first sign-in.
  useEffect(() => {
    if (prog.basics || run) return;
    const id = window.setTimeout(() => setRun({ id: 'basics', i: 0 }), 900);
    return () => window.clearTimeout(id);
  }, [prog.basics]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onTour = (e: Event) => { const id = (e as CustomEvent<string>).detail; if (tours[id]) setRun({ id, i: 0 }); };
    const onHash = () => setRoute(routeKey());
    window.addEventListener('centi:tour', onTour);
    window.addEventListener('hashchange', onHash);
    return () => { window.removeEventListener('centi:tour', onTour); window.removeEventListener('hashchange', onHash); };
  }, []);

  const tour = run ? tours[run.id] : null;
  const step = tour && run ? tour.steps[run.i] : null;

  // Go to the step's page, find its target, keep the spotlight on it.
  useLayoutEffect(() => {
    if (!step) return;
    let alive = true;
    let el: HTMLElement | null = null;
    if (step.href && window.location.hash !== step.href) window.location.hash = step.href;
    const measure = () => { if (alive) setRect(el ? el.getBoundingClientRect() : null); };
    const t1 = window.setTimeout(() => {
      el = findTarget(step.target);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 70 || r.bottom > window.innerHeight - 90) el.scrollIntoView({ block: r.height > window.innerHeight * 0.5 ? 'start' : 'center', behavior: 'instant' as ScrollBehavior });
      }
      measure();
      cardRef.current?.focus();
    }, step.href ? 380 : 60);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { alive = false; window.clearTimeout(t1); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  const justEnded = useRef(false);
  const end = useCallback((how: 'done' | 'skipped') => {
    if (!run) return;
    // a tip already waiting would pop up the instant the basics close: hold it until the next visit
    if (run.id === 'basics') { mark('tour:basics', { basics: how }); sessionStorage.setItem(NUDGE_KEY, 'after-basics:'); justEnded.current = true; }
    else mark(`tour:${run.id}`);
    setRun(null);
    setRect(null);
  }, [run, mark, NUDGE_KEY]);

  useEffect(() => {
    if (!run) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') end('skipped');
      if (e.key === 'ArrowRight') setRun((r) => (r && r.i < tours[r.id].steps.length - 1 ? { ...r, i: r.i + 1 } : r));
      if (e.key === 'ArrowLeft') setRun((r) => (r && r.i > 0 ? { ...r, i: r.i - 1 } : r));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, end, tours]);

  // ----- tips: first visit to a feature, or the next connected feature -----
  const seen = new Set(prog.seen ?? []);
  const pageTour = Object.values(tours).find((t) => t.route === route);
  const quiet = sharedQuiet();
  const offer = !quiet && !run && prog.basics && !prog.off && pageTour && !seen.has(`tour:${pageTour.id}`) && !seen.has(`offer:${pageTour.id}`) && !hidden.includes(`offer:${pageTour.id}`) ? pageTour : null;
  // the first render after the basics knows which tip was already waiting: hold that one until the next visit
  if (justEnded.current && prog.basics) {
    justEnded.current = false;
    if (candidateNudge) sessionStorage.setItem(NUDGE_KEY, `after-basics:${candidateNudge.id}`);
  }
  const shownThisVisit = sessionStorage.getItem(NUDGE_KEY);
  const candidate = !quiet && !run && !offer ? candidateNudge : undefined;
  const free = !shownThisVisit || (shownThisVisit.startsWith('after-basics:') && shownThisVisit !== `after-basics:${candidate?.id}`);
  const nudge = candidate && (free || shownThisVisit === candidate.id) ? candidate : undefined;
  const nudgeShown = nudge && !hidden.includes(`nudge:${nudge.id}`) ? nudge : undefined;
  useEffect(() => { if (nudgeShown) sessionStorage.setItem(NUDGE_KEY, nudgeShown.id); }, [nudgeShown]);
  // the card's real height, so it can be placed clear of the spotlight
  useLayoutEffect(() => { const h = cardRef.current?.offsetHeight; if (h && Math.abs(h - cardH0) > 4) setCardH0(h); });
  // while a tutorial runs, Centi's corner button and tips step aside
  useEffect(() => { document.body.classList.toggle('coaching', !!run); return () => document.body.classList.remove('coaching'); }, [run]);

  if (step && tour && run) {
    const last = run.i === tour.steps.length - 1;
    const pad = 8;
    const vw = window.innerWidth, vh = window.innerHeight;
    const cardW = Math.min(360, vw - 24);
    let style: React.CSSProperties = { width: cardW };
    if (rect) {
      // never on top of what it points at: below, above, then beside it; failing that, the edge farthest from it
      const cardH = cardH0 + 16, gap = pad + 10;
      const clampX = (x: number) => Math.min(Math.max(12, x), vw - cardW - 12);
      const clampY = (y: number) => Math.min(Math.max(12, y), vh - cardH - 12);
      const midX = clampX(rect.left + rect.width / 2 - cardW / 2);
      const midY = clampY(rect.top + rect.height / 2 - cardH / 2);
      if (vh - rect.bottom - gap >= cardH) style = { ...style, left: midX, top: rect.bottom + gap };
      else if (rect.top - gap >= cardH) style = { ...style, left: midX, top: rect.top - gap - cardH };
      else if (vw - rect.right - gap >= cardW + 12) style = { ...style, left: rect.right + gap, top: midY };
      else if (rect.left - gap >= cardW + 12) style = { ...style, left: rect.left - gap - cardW, top: midY };
      else if (rect.top + rect.height / 2 > vh / 2) style = { ...style, left: midX, top: 12 };
      else style = { ...style, left: midX, bottom: 12 };
    }
    return (
      <div className="coach" role="dialog" aria-modal="true" aria-label={`${tour.name} tutorial`}>
        {rect
          ? <div className="coach-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
          : <div className="coach-dim" />}
        <div className={`coach-card ${rect ? '' : 'center'}`} style={style} ref={cardRef} tabIndex={-1} key={`${run.id}-${run.i}`}>
          <div className="coach-head">
            <Mascot live key={step.title} mood={step.mood ?? (last ? 'cheer' : 'happy')} size={84} />
            <div><small>{tour.name} · {run.i + 1} of {tour.steps.length}</small><h3>{step.title}</h3></div>
            <button className="icon-btn" onClick={() => end('skipped')} aria-label="Close tutorial"><X size={16} /></button>
          </div>
          <p>{step.body}</p>
          <div className="coach-foot">
            <span className="coach-dots" aria-hidden="true">{tour.steps.map((_, i) => <i key={i} className={i === run.i ? 'on' : ''} />)}</span>
            {run.i > 0 && <button className="btn ghost sm" onClick={() => setRun({ ...run, i: run.i - 1 })}>Back</button>}
            <button className="btn sm" onClick={() => (last ? end('done') : setRun({ ...run, i: run.i + 1 }))}>{last ? (run.id === 'basics' ? "Let's go" : 'Got it') : 'Next'}</button>
          </div>
          {run.i === 0 && run.id === 'basics' && <button className="link coach-skip" onClick={() => end('skipped')}>Skip, I'll explore myself</button>}
        </div>
      </div>
    );
  }

  const tip = offer
    ? { key: `offer:${offer.id}`, text: `First time here? I can show you ${offer.topic} ${offer.steps.length === 1 ? "in one quick look" : `in ${offer.steps.length} quick steps`}.`, tour: offer.id }
    : nudgeShown ? { key: `nudge:${nudgeShown.id}`, text: nudgeShown.text, tour: nudgeShown.tour } : null;
  if (!tip) return null;
  return (
    <div className="centi-tip" role="status">
      <Mascot live mood="wave" size={68} />
      <div>
        <p>{tip.text}</p>
        <div className="row">
          <button className="btn sm" onClick={() => { mark(tip.key); setRun({ id: tip.tour, i: 0 }); }}>Show me</button>
          <button className="btn ghost sm" onClick={() => { mark(tip.key); setHidden((h) => [...h, tip.key]); }}>Not now</button>
        </div>
      </div>
      <button className="icon-btn" onClick={() => { mark(tip.key, { off: true }); setHidden((h) => [...h, tip.key]); }} title="Turn off tips" aria-label="Turn off tips"><X size={15} /></button>
    </div>
  );
}

