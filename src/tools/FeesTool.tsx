import { useToolT } from '../hooks/useToolT';
import { dueLabel, isDay } from '../lib/tools/dates';
import { sortDues } from '../lib/tools/dues';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

interface Fee { id: string; title: string; date: string; done: boolean; docs: { id: string; name: string; done: boolean }[] }

export default function FeesTool() {
  const tt = useToolT();
  const [items, set] = useTool<Fee[]>('fees', []);
  const put = (f: Fee) => set((a) => a.map((x) => (x.id === f.id ? f : x)));
  return (
    <ToolShell title="fe_title" sub="fe_sub">
      <p className="card p-4 text-subhead" role="note">{tt('fe_note')}</p>
      <Empty when={!items.length} />
      <List>
        {sortDues(items).map((f) => {
          const d = dueLabel(f.date);
          return (
            <Row key={f.id} title={f.title} note={`${f.date} · ${f.done ? tt('done') : tt(d.key, { n: d.n })}${f.docs.length ? ` · ${tt('fe_docs', { n: f.docs.filter((x) => x.done).length, m: f.docs.length })}` : ''}`} onDel={() => set((a) => a.filter((x) => x.id !== f.id))}>
              <Tick label={tt('done')} checked={f.done} onChange={() => put({ ...f, done: !f.done })} />
              <div className="w-full">
                {f.docs.map((x) => <Tick key={x.id} label={x.name} checked={x.done} onChange={() => put({ ...f, docs: f.docs.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })} />)}
                <Form fields={[{ k: 'name', label: tt('fe_doc'), max: 60 }]} onAdd={(v) => !!v.name && f.docs.length < 30 && put({ ...f, docs: [...f.docs, { id: newId(), name: v.name, done: false }] })} />
              </div>
            </Row>
          );
        })}
      </List>
      <Form fields={[{ k: 'title', label: tt('fe_item'), max: 100 }, { k: 'date', label: tt('du_date'), type: 'date' }]} onAdd={(v) => !!v.title && isDay(v.date!) && items.length < 200 && set((a) => [...a, { id: newId(), title: v.title!, date: v.date!, done: false, docs: [] }])} />
    </ToolShell>
  );
}
