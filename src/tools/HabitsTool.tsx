import { useToolT } from '../hooks/useToolT';
import { isoDay } from '../lib/tools/dates';
import { streak } from '../lib/tools/habits';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export default function HabitsTool() {
  const tt = useToolT();
  const [items, set] = useTool<{ id: string; name: string; days: string[] }[]>('habits', []);
  const today = isoDay();
  return (
    <ToolShell title="hb_title" sub="hb_sub">
      <Empty when={!items.length} />
      <List>{items.map((h) => (
        <Row key={h.id} title={h.name} note={tt('hb_streak', { n: streak(h.days, today) })} onDel={() => set(items.filter((x) => x.id !== h.id))}>
          <Tick label={tt('hb_done_today')} checked={h.days.includes(today)} onChange={() => set(items.map((x) => (x.id === h.id ? { ...x, days: x.days.includes(today) ? x.days.filter((d) => d !== today) : [...x.days, today].slice(-400) } : x)))} />
        </Row>
      ))}</List>
      <Form fields={[{ k: 'name', label: tt('hb_habit'), max: 60 }]} onAdd={(v) => !!v.name && items.length < 30 && set([...items, { id: newId(), name: v.name, days: [] }])} />
    </ToolShell>
  );
}
