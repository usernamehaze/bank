import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Moon, Palette, Sun, X } from 'lucide-react';
import { ACCENTS, NAV_MODES, useLook, type NavMode } from '../lib/look';
import type { Theme } from '../lib/device';

/** Open the theme & layout picker from anywhere (a menu item, the More sheet, Centi). */
export const openLook = () => window.dispatchEvent(new CustomEvent('centimo:look-open'));

const PHONE = '(max-width: 860px)';
function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const m = window.matchMedia(PHONE);
    const on = () => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

/** Accent theme, dark or light, and where the menu sits. */
export function LookPanel({ theme, toggleTheme, onClose }: { theme: Theme; toggleTheme: () => void; onClose?: () => void }) {
  const [look, setLook] = useLook();
  const phone = usePhone();
  // On a phone the sidebar and the rail are the same tab bar, so there are two choices.
  const navs: { id: NavMode; label: string }[] = phone
    ? [{ id: 'sidebar', label: 'Tab bar' }, { id: 'dock', label: 'Floating dock' }]
    : NAV_MODES.map((n) => ({ id: n.id, label: n.label }));
  const navOn = phone && look.nav === 'rail' ? 'sidebar' : look.nav;
  return (
    <div className="look-panel">
      <div className="look-head">
        <b>Workspace theme</b>
        {onClose && <button className="icon-btn sm" onClick={onClose} aria-label="Close"><X size={16} /></button>}
      </div>
      <div className="look-grid" role="radiogroup" aria-label="Workspace theme">
        {ACCENTS.map((a) => (
          <button key={a.id} role="radio" aria-checked={look.accent === a.id} className={look.accent === a.id ? 'on' : ''} onClick={() => setLook({ accent: a.id })}>
            <span className="look-dot" style={{ background: a.color }}>{look.accent === a.id && <Check size={12} strokeWidth={3} />}</span>
            <span><b>{a.name}</b><small>{a.note}</small></span>
          </button>
        ))}
      </div>
      <span className="look-label">Appearance</span>
      <div className="look-seg" role="radiogroup" aria-label="Appearance">
        <button role="radio" aria-checked={theme === 'dark'} className={theme === 'dark' ? 'on' : ''} onClick={() => theme !== 'dark' && toggleTheme()}><Moon size={14} /> Dark</button>
        <button role="radio" aria-checked={theme === 'light'} className={theme === 'light' ? 'on' : ''} onClick={() => theme !== 'light' && toggleTheme()}><Sun size={14} /> Light</button>
      </div>
      <span className="look-label">Navigation</span>
      <div className="look-seg" role="radiogroup" aria-label="Navigation">
        {navs.map((n) => (
          <button key={n.id} role="radio" aria-checked={navOn === n.id} className={navOn === n.id ? 'on' : ''} onClick={() => setLook({ nav: n.id })}>{n.label}</button>
        ))}
      </div>
    </div>
  );
}

/** The palette button in the top bar: a popover on a computer, a sheet on a phone. */
export function LookButton({ theme, toggleTheme }: { theme: Theme; toggleTheme: () => void }) {
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('centimo:look-open', on);
    return () => window.removeEventListener('centimo:look-open', on);
  }, []);
  useEffect(() => {
    if (!open || phone) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open, phone]);
  return (
    <div className="bell-wrap look-wrap" ref={ref}>
      <button className={`icon-btn ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-label="Theme and layout" title="Theme and layout" aria-expanded={open}><Palette size={18} /></button>
      {open && !phone && <div className="bell-menu look-menu" role="dialog" aria-label="Theme and layout"><LookPanel theme={theme} toggleTheme={toggleTheme} /></div>}
      {/* on the page root: the top bar's blur would trap a fixed sheet inside it */}
      {open && phone && createPortal(
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Theme and layout" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" />
            <LookPanel theme={theme} toggleTheme={toggleTheme} onClose={() => setOpen(false)} />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
