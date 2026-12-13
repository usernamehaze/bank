import { useState } from 'react';

export interface FlowDatum { key: string; label: string; range: string; a: number; b: number }

/** Two series side by side (e.g. money in / out, lent / collected). Hover or tap a period for its numbers; the rest dim. */
export function FlowChart({ data, names, format, height = 170, toggle, netLabel = 'Net' }: {
  data: FlowDatum[]; names: [string, string]; format: (n: number) => string; height?: number; netLabel?: string | null;
  toggle?: { value: string; options: { id: string; label: string }[]; onChange: (id: string) => void };
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
  const totA = data.reduce((s, d) => s + d.a, 0), totB = data.reduce((s, d) => s + d.b, 0);
  const h = hover != null ? data[hover] : null;
  return (
    <div className="cf">
      <div className="cf-top">
        <div className="cf-sum">
          <span><i className="in" /> {names[0]} <b>{format(totA)}</b></span>
          <span><i className="out" /> {names[1]} <b>{format(totB)}</b></span>
        </div>
        {toggle && (
          <div className="seg cf-seg" role="tablist" aria-label="Period">
            {toggle.options.map((o) => <button key={o.id} role="tab" aria-selected={toggle.value === o.id} className={toggle.value === o.id ? 'on' : ''} onClick={() => { toggle.onChange(o.id); setHover(null); }}>{o.label}</button>)}
          </div>
        )}
      </div>
      <div className="cf-plot chart" style={{ height }} onMouseLeave={() => setHover(null)}>
        <div className="cf-grid" aria-hidden="true">
          {[1, 0.5, 0].map((f) => <span key={f} style={{ bottom: `${f * 100}%` }}><em>{format(nice * f)}</em></span>)}
        </div>
        <div className={`cf-cols ${hover != null ? 'has-hover' : ''}`} key={toggle?.value}>
          {data.map((d, i) => (
            <button
              key={d.key} className={`cf-col ${hover === i ? 'on' : ''}`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}
              aria-label={`${d.range}: ${names[0]} ${format(d.a)}, ${names[1]} ${format(d.b)}`}
            >
              <span className="cf-bars">
                <i className="in" style={{ height: `${(d.a / nice) * 100}%`, animationDelay: `${i * 45}ms` }} />
                <i className="out" style={{ height: `${(d.b / nice) * 100}%`, animationDelay: `${i * 45 + 25}ms` }} />
              </span>
            </button>
          ))}
        </div>
        {h && hover != null && (
          <div className={`cf-tip ${hover >= data.length / 2 ? 'flip' : ''}`} role="status" style={{ left: `${((hover >= data.length / 2 ? hover : hover + 1) / data.length) * 100}%` }}>
            <small>{h.range}</small>
            <span><i className="in" /> {names[0]} <b>{format(h.a)}</b></span>
            <span><i className="out" /> {names[1]} <b>{format(h.b)}</b></span>
            {netLabel && <span className="net">{netLabel} <b>{h.a - h.b >= 0 ? '+' : '−'}{format(Math.abs(h.a - h.b))}</b></span>}
          </div>
        )}
      </div>
      <div className="cf-labels" aria-hidden="true">{data.map((d, i) => <span key={d.key} className={hover === i ? 'on' : ''}>{d.label}</span>)}</div>
    </div>
  );
}
