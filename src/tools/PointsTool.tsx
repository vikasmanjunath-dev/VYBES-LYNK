import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { isDay, isoDay } from '../lib/tools/dates';
import { Empty, Form, List, newId, Row, Stat, ToolShell, useTool } from './kit';

export default function PointsTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ goal: number; items: { id: string; title: string; points: number; date: string }[] }>('points', { goal: 100, items: [] });
  const total = d.items.reduce((n, x) => n + x.points, 0);
  return (
    <ToolShell title="pt_title" sub="pt_sub">
      <p className="px-1 text-footnote text-muted">{tt('pt_note')}</p>
      <TextField label={tt('pt_goal')} type="number" min={1} value={d.goal || ''} onChange={(e) => set({ ...d, goal: Math.max(0, Number(e.target.value)) })} />
      <Stat>{tt('pt_total', { n: total })} · {tt('pt_left', { n: Math.max(0, d.goal - total) })}</Stat>
      {d.goal > 0 && <progress className="w-full" max={d.goal} value={Math.min(total, d.goal)} aria-label={tt('pt_goal')} />}
      <Empty when={!d.items.length} />
      <List>{d.items.map((x) => <Row key={x.id} title={x.title} note={`${x.points} · ${x.date}`} onDel={() => set({ ...d, items: d.items.filter((y) => y.id !== x.id) })} />)}</List>
      <Form fields={[{ k: 'title', label: tt('pt_activity'), max: 100 }, { k: 'points', label: tt('pt_points'), type: 'number' }, { k: 'date', label: tt('ex_date'), type: 'date', init: isoDay() }]} onAdd={(v) => {
        const points = Number(v.points);
        return !!v.title && points > 0 && points <= 1000 && isDay(v.date!) && d.items.length < 200 && set({ ...d, items: [{ id: newId(), title: v.title, points, date: v.date! }, ...d.items] });
      }} />
    </ToolShell>
  );
}
