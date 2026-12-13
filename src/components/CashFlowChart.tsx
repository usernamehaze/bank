import { useMemo, useState } from 'react';
import { cashFlowBuckets } from '../lib/activity';
import type { Entry } from '../lib/types';
import { FlowChart } from './FlowChart';

/** Money in vs money out with a Weekly / Monthly switch. */
export function CashFlowChart({ entries, today, format, height = 170 }: { entries: Entry[]; today: string; format: (n: number) => string; height?: number }) {
  const [mode, setMode] = useState<'weekly' | 'monthly'>('monthly');
  const data = useMemo(() => cashFlowBuckets(entries, today, mode, mode === 'weekly' ? 8 : 6).map((d) => ({ key: d.key, label: d.label, range: d.range, a: d.moneyIn, b: d.moneyOut })), [entries, today, mode]);
  return (
    <FlowChart data={data} names={['Money in', 'Money out']} format={format} height={height}
      toggle={{ value: mode, options: [{ id: 'weekly', label: 'Weekly' }, { id: 'monthly', label: 'Monthly' }], onChange: (id) => setMode(id as 'weekly' | 'monthly') }} />
  );
}
