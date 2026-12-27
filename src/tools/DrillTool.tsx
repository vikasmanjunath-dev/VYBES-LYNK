import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Chip';
import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { question } from '../lib/tools/drill';
import { Stat, ToolShell, useTool } from './kit';

const ROUND = 10;

export default function DrillTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ best: Record<string, { score: number; secs: number }> }>('drill', { best: {} });
  const [level, setLevel] = useState<'1' | '2' | '3'>('1');
  const [run, setRun] = useState<{ n: number; score: number; q: ReturnType<typeof question>; from: number } | null>(null);
  const [value, setValue] = useState('');
  const [said, setSaid] = useState('');
  const next = () => question(Math.random, Number(level) as 1 | 2 | 3);
  const answer = (e: FormEvent) => {
    e.preventDefault();
    if (!run || !value.trim()) return;
    const right = Number(value) === run.q.answer;
    const score = run.score + (right ? 1 : 0);
    let msg = right ? tt('dr_right') : tt('dr_wrong', { n: run.q.answer });
    if (run.n + 1 >= ROUND) {
      const secs = Math.round((Date.now() - run.from) / 1000), best = d.best[level];
      if (!best || score > best.score || (score === best.score && secs < best.secs)) set({ best: { ...d.best, [level]: { score, secs } } });
      msg = `${msg} ${tt('dr_score', { n: score })}`;
      setRun(null);
    } else setRun({ ...run, n: run.n + 1, score, q: next() });
    setSaid(msg);
    setValue('');
  };
  const best = d.best[level];
  return (
    <ToolShell title="dr_title" sub="dr_sub">
      {!run && <><Segmented label={tt('dr_level')} value={level} onChange={setLevel} options={(['1', '2', '3'] as const).map((v) => ({ value: v, label: v }))} />
        <Button full variant="primary" onClick={() => { setSaid(''); setRun({ n: 0, score: 0, q: next(), from: Date.now() }); }}>{tt('fo_start')}</Button></>}
      {run && (
        <form onSubmit={answer} className="card space-y-3 p-4">
          <p className="text-center text-title2">{run.n + 1}/{ROUND}: {run.q.text}</p>
          <TextField label={tt('dr_answer')} inputMode="numeric" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
          <Button type="submit" full variant="primary">{tt('dr_check')}</Button>
        </form>
      )}
      <p role="status" className="text-center font-semibold">{said}</p>
      {best && <Stat>{tt('dr_best', { n: best.score })} ({best.secs}s)</Stat>}
    </ToolShell>
  );
}
