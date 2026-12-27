import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { useToolT } from '../hooks/useToolT';
import { addDays, isoDay } from '../lib/tools/dates';
import { pruneMood } from '../lib/tools/mood';
import { ToolShell, useTool } from './kit';

const PHASES = [['cm_in', 4], ['cm_hold', 4], ['cm_out', 6]] as const;

export default function CalmTool() {
  const tt = useToolT();
  const [mood, set] = useTool<Record<string, number>>('mood', {});
  const [sec, setSec] = useState<number | null>(null);
  const today = isoDay();
  const on = sec !== null;
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setSec((s) => (s ?? 0) + 1), 1000);
    return () => clearInterval(id);
  }, [on]);
  const t = (sec ?? 0) % 14;
  const phase = PHASES[t < 4 ? 0 : t < 8 ? 1 : 2][0];
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  return (
    <ToolShell title="cm_title" sub="cm_sub">
      <p className="px-1 text-footnote text-muted">{tt('cm_private')}</p>
      <div className="card p-4" role="group" aria-label={tt('cm_how')}>
        <p className="mb-2 font-semibold">{tt('cm_how')}</p>
        <div className="flex flex-wrap gap-2">{([1, 2, 3, 4, 5] as const).map((n) => <Button key={n} size="sm" variant={mood[today] === n ? 'primary' : 'secondary'} aria-pressed={mood[today] === n} onClick={() => set(pruneMood({ ...mood, [today]: n }, today))}>{tt(`cm_m${n}`)}</Button>)}</div>
      </div>
      {(mood[today] ?? 3) <= 2 && <Link to="/tools/help" className="inline-flex min-h-11 items-center font-semibold text-accent">{tt('cm_help')}</Link>}
      <div aria-hidden className="flex h-10 items-end gap-px">{days.map((d) => <span key={d} className={clsx('flex-1 rounded-sm', mood[d] ? 'bg-accent' : 'bg-line')} style={{ height: `${(mood[d] ?? 0.3) * 20}%` }} />)}</div>
      <details className="card p-4"><summary className="min-h-11 cursor-pointer">{tt('cm_list')}</summary><ul>{days.filter((d) => mood[d]).map((d) => <li key={d}>{d}: {tt(`cm_m${mood[d] as 1 | 2 | 3 | 4 | 5}`)}</li>)}</ul></details>
      <div className="card space-y-3 p-4 text-center">
        {on && <p className="text-title2" role="status">{tt(phase)}</p>}
        <Button onClick={() => setSec(on ? null : 0)}>{on ? tt('fo_stop') : tt('cm_breathe')}</Button>
      </div>
    </ToolShell>
  );
}
