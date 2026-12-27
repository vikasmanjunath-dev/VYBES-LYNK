import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { week } from '../lib/tools/semester';
import { Form, List, newId, Row, Stat, Tick, ToolShell, useTool } from './kit';

interface Goal { id: string; text: string; done: boolean }

export default function SemesterTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ start: string; end: string; goals: Goal[]; archive: { name: string; goals: Goal[] }[] }>('semester', { start: '', end: '', goals: [], archive: [] });
  const w = week(d.start, d.end);
  return (
    <ToolShell title="sm_title" sub="sm_sub">
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <TextField label={tt('sm_start')} type="date" value={d.start} onChange={(e) => set({ ...d, start: e.target.value })} />
        <TextField label={tt('sm_end')} type="date" value={d.end} onChange={(e) => set({ ...d, end: e.target.value })} />
      </div>
      {d.start && d.end && !w && <p role="alert">{tt('check')}</p>}
      {w && <><Stat>{tt('sm_week', { n: w.n, m: w.of })} · {w.pct}%</Stat><progress className="w-full" max={100} value={w.pct} aria-label={tt('sm_title')} /></>}
      <List>{d.goals.map((g) => <Row key={g.id} title={g.text} onDel={() => set({ ...d, goals: d.goals.filter((x) => x.id !== g.id) })}><Tick label={tt('done')} checked={g.done} onChange={() => set({ ...d, goals: d.goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)) })} /></Row>)}</List>
      <Form fields={[{ k: 'text', label: tt('sm_goal'), max: 200 }]} onAdd={(v) => !!v.text && d.goals.length < 50 && set({ ...d, goals: [...d.goals, { id: newId(), text: v.text, done: false }] })} />
      {d.goals.length > 0 && <Button onClick={() => set({ start: '', end: '', goals: [], archive: [{ name: `${d.start} - ${d.end}`, goals: d.goals }, ...d.archive].slice(0, 12) })}>{tt('sm_archive')}</Button>}
      {d.archive.length > 0 && <><h2 className="text-title3">{tt('sm_past')}</h2><List>{d.archive.map((a, i) => <Row key={i} title={a.name} note={a.goals.map((g) => `${g.done ? '✓' : '○'} ${g.text}`).join('\n')} />)}</List></>}
    </ToolShell>
  );
}
