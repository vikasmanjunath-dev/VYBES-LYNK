import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { useToolT } from '../hooks/useToolT';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

interface Todo { id: string; text: string; when: 'today' | 'later'; done: boolean }

export default function TodoTool() {
  const tt = useToolT();
  const [items, set] = useTool<Todo[]>('todo', []);
  const [gone, setGone] = useState<{ item: Todo; at: number } | null>(null);
  const group = (when: Todo['when']) => (
    <>
      <h2 className="text-title3">{tt(`tdo_${when}`)}</h2>
      <List>{items.filter((x) => x.when === when).map((x) => (
        <Row key={x.id} title={x.text} onDel={() => { setGone({ item: x, at: items.indexOf(x) }); set(items.filter((y) => y.id !== x.id)); }}>
          <Tick label={tt('done')} checked={x.done} onChange={() => set(items.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} />
        </Row>
      ))}</List>
    </>
  );
  return (
    <ToolShell title="tdo_title" sub="tdo_sub">
      <Empty when={!items.length} />
      {gone && <div role="status" className="card flex items-center justify-between p-3"><span>{gone.item.text}</span><Button size="sm" onClick={() => { set([...items.slice(0, gone.at), gone.item, ...items.slice(gone.at)]); setGone(null); }}>{tt('undo')}</Button></div>}
      {group('today')}
      {group('later')}
      {items.some((x) => x.done) && <Button variant="ghost" onClick={() => set(items.filter((x) => !x.done))}>{tt('tdo_clear_done')}</Button>}
      <Form fields={[{ k: 'text', label: tt('tdo_item'), max: 200 }, { k: 'when', label: tt('tdo_when'), type: 'select', options: [['today', tt('tdo_today')], ['later', tt('tdo_later')]] }]}
        onAdd={(v) => !!v.text && items.length < 200 && set([...items, { id: newId(), text: v.text, when: v.when as Todo['when'], done: false }])} />
    </ToolShell>
  );
}
