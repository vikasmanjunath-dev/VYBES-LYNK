import { useToolT } from '../hooks/useToolT';
import { covered, type Course } from '../lib/tools/syllabus';
import { Empty, Form, List, newId, Row, Stat, ToolShell, useTool } from './kit';

export default function SyllabusTool() {
  const tt = useToolT();
  const [items, set] = useTool<Course[]>('syllabus', []);
  const change = (cid: string, mid: string, patch: { name?: string; done?: boolean }) => set((x) => x.map((c) => (c.id === cid ? { ...c, modules: c.modules.map((m) => (m.id === mid ? { ...m, ...patch } : m)) } : c)));
  return (
    <ToolShell title="sy_title" sub="sy_sub">
      <Empty when={!items.length} />
      {items.length > 1 && <Stat>{tt('sy_overall')}: {tt('sy_covered', { p: covered(items.flatMap((c) => c.modules)) })}</Stat>}
      <List>
        {items.map((c) => (
          <Row key={c.id} title={c.subject} note={tt('sy_covered', { p: covered(c.modules) })} onDel={() => set((x) => x.filter((y) => y.id !== c.id))}>
            <progress className="w-full" max={100} value={covered(c.modules)} aria-label={c.subject}>{covered(c.modules)}%</progress>
            {c.modules.map((m, i) => (
              <div key={m.id} className="flex w-full items-center gap-2">
                <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center" data-testid="tick-hit"><input type="checkbox" className="h-5 w-5" aria-label={tt('sy_module', { n: i + 1 })} checked={m.done} onChange={() => change(c.id, m.id, { done: !m.done })} /></label>
                <input className="min-h-11 flex-1 rounded-lg bg-transparent px-2" aria-label={`${tt('sy_name')} ${i + 1}`} maxLength={80} value={m.name} placeholder={tt('sy_module', { n: i + 1 })} onChange={(e) => change(c.id, m.id, { name: e.target.value })} />
              </div>
            ))}
          </Row>
        ))}
      </List>
      <Form fields={[{ k: 'subject', label: tt('att_subject'), max: 60 }]}
        onAdd={(v) => !!v.subject && items.length < 200 && set((x) => [...x, { id: newId(), subject: v.subject!, modules: [1, 2, 3, 4, 5].map(() => ({ id: newId(), name: '', done: false })) }])} />
    </ToolShell>
  );
}
