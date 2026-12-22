import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { BellOff, Check, ChevronsRight } from 'lucide-react';
import type { RiskLevel } from '../lib/urlChecker';
import type { Severity } from '../lib/types';

export function Card({ title, action, children, className = '', id, 'data-w': dataW }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string; 'data-w'?: string }) {
  return (
    <section className={`card ${className}`} id={id} data-w={dataW}>
      {(title || action) && (
        <header className="card-head">
          {title && <h3>{title}</h3>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone ?? ''}`}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

const SEV_LABEL: Record<Severity | RiskLevel, string> = {
  info: 'Info', warning: 'Warning', critical: 'Critical', safe: 'Low risk', suspicious: 'Suspicious', dangerous: 'Dangerous',
};

export function Badge({ kind, children }: { kind: Severity | RiskLevel | 'neutral' | 'good'; children?: ReactNode }) {
  return <span className={`badge badge-${kind}`}>{children ?? (kind in SEV_LABEL ? SEV_LABEL[kind as Severity] : kind)}</span>;
}

export function Progress({ value, tone }: { value: number; tone?: 'good' | 'warn' | 'bad' }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-bar ${tone ?? ''}`} style={{ width: `${v * 100}%` }} />
    </div>
  );
}

export interface BarDatum {
  label: string;
  values: { value: number; color: string; name: string }[];
}

/** Minimal grouped bar chart in SVG. */
export function BarChart({ data, height = 180, format }: { data: BarDatum[]; height?: number; format: (n: number) => string }) {
  const max = Math.max(1, ...data.flatMap((d) => d.values.map((v) => v.value)));
  const groupW = 100 / Math.max(1, data.length);
  const series = data[0]?.values ?? [];
  const barW = (groupW * 0.7) / Math.max(1, series.length);
  return (
    <div className="chart">
      <svg viewBox={`0 0 100 ${height / 3}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label="Bar chart">
        {data.map((d, i) =>
          d.values.map((v, j) => {
            const h = (v.value / max) * (height / 3 - 2);
            return (
              <rect key={`${i}-${j}`} x={i * groupW + groupW * 0.15 + j * barW} y={height / 3 - h} width={barW * 0.92} height={h} fill={v.color} rx={0.6} style={{ animationDelay: `${i * 70 + j * 35}ms` }}>
                <title>{`${d.label} · ${v.name}: ${format(v.value)}`}</title>
              </rect>
            );
          }),
        )}
      </svg>
      <div className="chart-labels">
        {data.map((d) => (
          <span key={d.label} style={{ width: `${groupW}%` }}>{d.label}</span>
        ))}
      </div>
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>
        ))}
      </div>
    </div>
  );
}

/** Semicircle gauge for credit score (300–850) or risk (0–100). */
export function Gauge({ value, min, max, label, color }: { value: number; min: number; max: number; label: string; color: string }) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = Math.PI * (1 - t);
  const x = 50 + 40 * Math.cos(angle);
  const y = 50 - 40 * Math.sin(angle);
  return (
    <svg viewBox="0 0 100 60" className="gauge" role="img" aria-label={`${label}: ${value}`}>
      <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="var(--line)" strokeWidth="8" strokeLinecap="round" />
      <path d={`M10 50 A40 40 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />
      <text x="50" y="44" textAnchor="middle" className="gauge-value">{value}</text>
      <text x="50" y="57" textAnchor="middle" className="gauge-label">{label}</text>
    </svg>
  );
}

export const riskColor = (level: RiskLevel) => (level === 'dangerous' ? 'var(--bad)' : level === 'suspicious' ? 'var(--warn)' : 'var(--good)');

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

/** Donut chart for category breakdowns. Uses tints of the three brand colours. */
export function Donut({ data, format, size = 150 }: { data: { label: string; value: number }[]; format: (n: number) => string; size?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  const tones = ['var(--gold)', 'color-mix(in srgb, var(--gold) 55%, var(--card))', 'var(--accent)', 'color-mix(in srgb, var(--ink) 75%, var(--card))', 'color-mix(in srgb, var(--gold) 25%, var(--card))', 'var(--line)'];
  const r = 15.9155; // circumference 100
  let offset = 25;
  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" width={size} height={size} role="img" aria-label="Donut chart" className="chart">
        <circle cx="21" cy="21" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        {total > 0 && data.map((d, i) => {
          const pct = (d.value / total) * 100;
          const el = <circle key={d.label} style={{ animationDelay: `${150 + i * 90}ms` }} cx="21" cy="21" r={r} fill="none" stroke={tones[i % tones.length]} strokeWidth="6" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={offset}><title>{`${d.label}: ${format(d.value)}`}</title></circle>;
          offset -= pct;
          return el;
        })}
      </svg>
      <ul className="donut-legend">
        {data.map((d, i) => (
          <li key={d.label}><i style={{ background: tones[i % tones.length] }} /><span>{d.label}</span><b>{format(d.value)}</b></li>
        ))}
      </ul>
    </div>
  );
}

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A number that counts up to its value (and eases between values when it changes). */
export function CountUp({ value, format, duration = 900 }: { value: number; format: (n: number) => string; duration?: number }) {
  const from = useRef(prefersReducedMotion() ? value : 0);
  const [shown, setShown] = useState(from.current);
  useEffect(() => {
    if (prefersReducedMotion()) { setShown(value); from.current = value; return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const v = a + (value - a) * (1 - Math.pow(1 - k, 3));
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span className="count">{format(shown)}</span>;
}

/** Drag the knob to the end to confirm. Keyboard: focus the knob and press Enter or Space. */
export function SlideToConfirm({ label, doneLabel = 'Done', onConfirm, disabled = false }: { label: string; doneLabel?: string; onConfirm: () => void; disabled?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState<null | { start: number; max: number }>(null);
  const [done, setDone] = useState(false);
  const finish = () => {
    const max = (track.current?.clientWidth ?? 0) - 56;
    setX(max);
    setDone(true);
    window.setTimeout(onConfirm, 380);
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || done) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capturable pointer */ }
    setDrag({ start: e.clientX - x, max: (track.current?.clientWidth ?? 0) - 56 });
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    setX(Math.max(0, Math.min(drag.max, e.clientX - drag.start)));
  };
  const up = () => {
    if (!drag) return;
    if (x >= drag.max * 0.85) finish();
    else setX(0);
    setDrag(null);
  };
  const key = (e: KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && !disabled && !done) { e.preventDefault(); finish(); }
  };
  const max = Math.max(1, (track.current?.clientWidth ?? 1) - 56);
  return (
    <div ref={track} className={`slide ${done ? 'done' : ''} ${drag ? 'dragging' : ''} ${disabled ? 'disabled' : ''}`}>
      <span className="slide-fill" style={{ width: x + 52 }} />
      <span className="slide-label" style={{ opacity: done ? 1 : 1 - (x / max) * 1.2 }}>{done ? doneLabel : label}</span>
      <button
        type="button" className={`slide-knob ${drag ? 'dragging' : ''}`} style={{ transform: `translateX(${x}px)` }} aria-label={label} disabled={disabled}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      >
        {done ? <Check size={22} /> : <ChevronsRight size={22} />}
      </button>
    </div>
  );
}

/** Friendly empty state with a little animated bell. */
export function AllCaughtUp({ title = 'All caught up.', children }: { title?: string; children?: ReactNode }) {
  return (
    <div className="caught">
      <span className="caught-icon"><BellOff size={30} /></span>
      <b>{title}</b>
      <small className="muted">{children ?? "Nothing new here. We'll let you know the moment something needs your attention."}</small>
    </div>
  );
}
