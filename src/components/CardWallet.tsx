import { useLayoutEffect, useRef, useState, type Ref } from 'react';
import { Landmark, Smartphone, Star, Trash2, Wifi } from 'lucide-react';
import type { FundingSource } from '../lib/types';

type Kind = FundingSource['kind'];
const KIND_NAME: Record<Kind, string> = { bank: 'Bank account', card: 'Debit card', ewallet: 'Mobile wallet' };
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where the next new card should fly in from (the live preview card), in screen pixels. */
let flyFrom: DOMRect | null = null;
let snapNow: (() => void) | null = null;
/** Call just before adding a card: notes the preview's spot and where every card sits now. */
export const rememberFlyFrom = (el: HTMLElement | null) => { flyFrom = el ? el.getBoundingClientRect() : null; snapNow?.(); };

/** One card face. Only the name the person typed and the last 4 digits ever show. */
export function MoneyCard({ kind, provider, last4, holder, primary, preview, innerRef }: {
  kind: Kind; provider: string; last4: string; holder?: string; primary?: boolean; preview?: boolean; innerRef?: Ref<HTMLDivElement>;
}) {
  const digits = (last4 + '••••').slice(0, 4).split('');
  return (
    <div ref={innerRef} className={`mcard k-${kind} ${preview ? 'preview' : ''}`} aria-label={`${KIND_NAME[kind]}, ${provider || 'no name yet'}, ending ${last4 || 'not entered'}`}>
      <i className="mc-shape a" aria-hidden="true" /><i className="mc-shape b" aria-hidden="true" />
      <div className="mc-top">
        <b className="mc-name">{provider || (kind === 'ewallet' ? 'Your wallet' : 'Your bank')}</b>
        {primary ? <em className="mc-primary"><Star size={11} /> Primary</em> : <small>{KIND_NAME[kind]}</small>}
      </div>
      <div className="mc-mid">
        {kind === 'card' ? <span className="mc-chip" aria-hidden="true"><i /><i /><i /></span> : kind === 'bank' ? <Landmark size={26} aria-hidden="true" /> : <Smartphone size={26} aria-hidden="true" />}
        {kind === 'card' && <Wifi size={20} className="mc-tap" aria-hidden="true" />}
      </div>
      <div className="mc-num" aria-hidden="true">
        <span>••••</span>{kind === 'card' && <><span>••••</span><span>••••</span></>}
        <span className="mc-last">{digits.map((d, i) => <i key={i + d} className={d === '•' ? '' : 'typed'}>{d}</i>)}</span>
      </div>
      <div className="mc-foot">
        <small>{holder || ' '}</small>
        <img src="brand/centimo/split-coin-intro-mark.svg" alt="" width={26} height={26} />
      </div>
    </div>
  );
}

/**
 * Linked banks, cards and wallets as a stacked wallet. Tap a card to pull it out.
 * New cards fly in from the preview (or slide up from the pocket), removed cards slide out, the rest settle (FLIP).
 */
export function CardWallet({ items, holder, onPrimary, onRemove }: {
  items: FundingSource[]; holder?: string; onPrimary?: (id: string) => void; onRemove?: (id: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, DOMRect>>(new Map());
  const known = useRef<Set<string> | null>(null);

  const snap = () => {
    const m = new Map<string, DOMRect>();
    box.current?.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => m.set(el.dataset.card!, el.getBoundingClientRect()));
    before.current = m;
  };
  snapNow = snap;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const first = known.current === null;
    const prev = known.current ?? new Set<string>();
    known.current = new Set(items.map((f) => f.id));
    if (first || still()) { before.current = new Map(); return; }
    const ease = 'cubic-bezier(.2,.9,.3,1)';
    let fresh: HTMLElement | null = null;
    el.querySelectorAll<HTMLElement>('[data-card]').forEach((node) => {
      const id = node.dataset.card!;
      const now = node.getBoundingClientRect();
      const was = before.current.get(id);
      if (!prev.has(id)) {
        fresh = node;
        node.classList.add('fresh');
        setTimeout(() => node.classList.remove('fresh'), 1600);
        if (flyFrom) {
          const f = flyFrom; flyFrom = null;
          const dx = f.left - now.left, dy = f.top - now.top, s = f.width / now.width;
          node.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${s})`, zIndex: 9 },
            { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 30}px) scale(${(s + 1) / 2 * 1.04}) rotateZ(-3deg) rotateX(18deg)`, offset: 0.5 },
            { transform: 'none' },
          ], { duration: 750, easing: ease });
        } else {
          node.animate([
            { opacity: 0, transform: 'translateY(140px) rotateX(60deg) scale(0.9)' },
            { opacity: 1, transform: 'translateY(-14px) rotateX(-6deg) scale(1.02)', offset: 0.7 },
            { transform: 'none' },
          ], { duration: 700, easing: ease });
        }
      } else if (was && (was.top !== now.top || was.left !== now.left)) {
        node.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: 'none' }], { duration: 450, easing: ease });
      }
    });
    (fresh as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    before.current = new Map();
  });

  const remove = (id: string) => {
    const node = box.current?.querySelector<HTMLElement>(`[data-card="${id}"]`);
    snap();
    setOpen(null);
    if (!node || still()) { onRemove?.(id); return; }
    node.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translateX(-14px) rotate(-2deg)', opacity: 1, offset: 0.25 },
      { transform: 'translateX(120%) rotate(10deg)', opacity: 0 },
    ], { duration: 420, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }).finished.then(() => { snap(); onRemove?.(id); });
  };

  return (
    <div className={`wallet ${items.length ? '' : 'empty'}`} ref={box}>
      {items.map((f) => (
        <div key={f.id} data-card={f.id} className={`wallet-slot ${open === f.id ? 'open' : ''}`}>
          <button type="button" className="wallet-card-btn" onClick={() => { snap(); setOpen((o) => (o === f.id ? null : f.id)); }} aria-expanded={open === f.id} aria-label={`${f.provider} ${KIND_NAME[f.kind]} ending ${f.last4}. Tap for options`}>
            <MoneyCard kind={f.kind} provider={f.provider} last4={f.last4} holder={holder} primary={f.primary} />
          </button>
          {(onPrimary || onRemove) && (
            <div className="wallet-actions" hidden={open !== f.id}>
              {onPrimary && !f.primary && <button type="button" className="btn sm ghost" onClick={() => { snap(); onPrimary(f.id); }}><Star size={14} /> Make primary</button>}
              {onRemove && <button type="button" className="btn sm ghost danger" onClick={() => remove(f.id)}><Trash2 size={14} /> Unlink</button>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
