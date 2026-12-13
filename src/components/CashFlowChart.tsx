import { useMemo, useState } from 'react';
import { cashFlowBuckets } from '../lib/activity';
import type { Entry } from '../lib/types';

/** Money in vs money out with a Weekly / Monthly switch. Hover or tap a period for the numbers. */
export function CashFlowChart({ entries, today, format, height = 170 }: { entries: Entry[]; today: string; format: (n: number) => string; height?: number }) {
  const [mode, setMode] = useState<'weekly' | 'monthly'>('monthly');
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => cashFlowBuckets(entries, today, mode, mode === 'weekly' ? 8 : 6), [entries, today, mode]);
  const max = Math.max(1, ...data.flatMap((d) => [d.moneyIn, d.moneyOut]));
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
  const totIn = data.reduce((a, d) => a + d.moneyIn, 0), totOut = data.reduce((a, d) => a + d.moneyOut, 0);
  const h = hover != null ? data[hover] : null;

  return (
    <div className="cf">
      <div className="cf-top">
        <div className="cf-sum">
          <span><i className="in" /> Money in <b>{format(totIn)}</b></span>
          <span><i className="out" /> Money out <b>{format(totOut)}</b></span>
        </div>
        <div className="seg cf-seg" role="tablist" aria-label="Period">
          <button role="tab" aria-selected={mode === 'weekly'} className={mode === 'weekly' ? 'on' : ''} onClick={() => { setMode('weekly'); setHover(null); }}>Weekly</button>
          <button role="tab" aria-selected={mode === 'monthly'} className={mode === 'monthly' ? 'on' : ''} onClick={() => { setMode('monthly'); setHover(null); }}>Monthly</button>
        </div>
      </div>
      <div className="cf-plot chart" style={{ height }} onMouseLeave={() => setHover(null)}>
        <div className="cf-grid" aria-hidden="true">
          {[1, 0.5, 0].map((f) => <span key={f} style={{ bottom: `${f * 100}%` }}><em>{format(nice * f)}</em></span>)}
        </div>
        <div className={`cf-cols ${hover != null ? 'has-hover' : ''}`} key={mode}>
          {data.map((d, i) => (
            <button
              key={d.key} className={`cf-col ${hover === i ? 'on' : ''}`} style={{ animationDelay: `${i * 45}ms` }}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)}
              aria-label={`${d.range}: money in ${format(d.moneyIn)}, money out ${format(d.moneyOut)}`}
            >
              <span className="cf-bars">
                <i className="in" style={{ height: `${(d.moneyIn / nice) * 100}%`, animationDelay: `${i * 45}ms` }} />
                <i className="out" style={{ height: `${(d.moneyOut / nice) * 100}%`, animationDelay: `${i * 45 + 25}ms` }} />
              </span>
            </button>
          ))}
        </div>
        {h && hover != null && (
          <div className={`cf-tip ${hover >= data.length / 2 ? 'flip' : ''}`} role="status" style={{ left: `${((hover >= data.length / 2 ? hover : hover + 1) / data.length) * 100}%` }}>
            <small>{h.range}</small>
            <span><i className="in" /> Money in <b>{format(h.moneyIn)}</b></span>
            <span><i className="out" /> Money out <b>{format(h.moneyOut)}</b></span>
            <span className="net">Net <b>{h.moneyIn - h.moneyOut >= 0 ? '+' : '−'}{format(Math.abs(h.moneyIn - h.moneyOut))}</b></span>
          </div>
        )}
      </div>
      <div className="cf-labels" aria-hidden="true">{data.map((d, i) => <span key={d.key} className={hover === i ? 'on' : ''}>{d.label}</span>)}</div>
    </div>
  );
}
