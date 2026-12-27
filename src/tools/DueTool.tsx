import { useToolT } from '../hooks/useToolT';
import { dueLabel, isDay } from '../lib/tools/dates';
import { sortDues, type Due } from '../lib/tools/dues';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

const KINDS = ['assignment', 'lab', 'record', 'other'] as const;

export default function DueTool() {
  const tt = useToolT();
  const [items, set] = useTool<Due[]>('due', []);
  return (
    <ToolShell title="du_title" sub="du_sub">
      <Empty when={!items.length} />
      <List>
        {sortDues(items).map((x) => {
          const d = dueLabel(x.date);
          return (
            <Row key={x.id} title={x.title} note={`${tt(`du_kind_${x.kind}`)} · ${x.date} · ${x.done ? tt('done') : tt(d.key, { n: d.n })}`} onDel={() => set((a) => a.filter((y) => y.id !== x.id))}>
              <Tick label={tt('done')} checked={x.done} onChange={() => set((a) => a.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} />
            </Row>
          );
        })}
      </List>
      <Form fields={[{ k: 'title', label: tt('du_name'), max: 100 }, { k: 'kind', label: tt('du_kind'), type: 'select', options: KINDS.map((k) => [k, tt(`du_kind_${k}`)]) }, { k: 'date', label: tt('du_date'), type: 'date' }]}
        onAdd={(v) => !!v.title && isDay(v.date!) && items.length < 200 && set((a) => [...a, { id: newId(), title: v.title!, kind: v.kind as Due['kind'], date: v.date!, done: false }])} />
    </ToolShell>
  );
}
