import type { ReactNode } from 'react';
import type { RiskLevel } from '../lib/urlChecker';
import type { Severity } from '../lib/types';

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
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
  info: 'Info', warning: 'Warning', critical: 'Critical', safe: 'Safe', suspicious: 'Suspicious', dangerous: 'Dangerous',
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
              <rect key={`${i}-${j}`} x={i * groupW + groupW * 0.15 + j * barW} y={height / 3 - h} width={barW * 0.92} height={h} fill={v.color} rx={0.6}>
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
