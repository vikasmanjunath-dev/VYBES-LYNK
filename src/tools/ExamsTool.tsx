import { useToolT } from '../hooks/useToolT';
import { daysUntil, dueLabel, isDay } from '../lib/tools/dates';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export interface Exam { id: string; subject: string; date: string; time?: string; kit: string[] }
const KIT = ['hall', 'id', 'pens', 'calc', 'water'] as const;

export default function ExamsTool() {
  const tt = useToolT();
  const [items, set] = useTool<Exam[]>('exams', []);
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  const row = (e: Exam) => {
    const due = dueLabel(e.date);
    const past = daysUntil(e.date) < 0;
    return (
      <Row key={e.id} title={e.subject} note={`${e.date}${e.time ? ` ${e.time}` : ''} · ${past ? tt('done') : tt(due.key, { n: due.n })}`} onDel={() => set((x) => x.filter((y) => y.id !== e.id))}>
        {!past && <div role="group" aria-label={tt('ex_kit')} className="flex w-full flex-wrap gap-x-4">
          {KIT.map((k) => <Tick key={k} label={tt(`ex_k_${k}`)} checked={e.kit.includes(k)} onChange={() => set((x) => x.map((y) => (y.id === e.id ? { ...y, kit: y.kit.includes(k) ? y.kit.filter((i) => i !== k) : [...y.kit, k] } : y)))} />)}
        </div>}
      </Row>
    );
  };
  const next = sorted.filter((e) => daysUntil(e.date) >= 0), past = sorted.filter((e) => daysUntil(e.date) < 0);
  return (
    <ToolShell title="ex_title" sub="ex_sub">
      <Empty when={!items.length} />
      <List>{next.map(row)}</List>
      {past.length > 0 && <><h2 className="text-title3">{tt('ex_past')}</h2><List>{past.map(row)}</List></>}
      <Form fields={[{ k: 'subject', label: tt('att_subject'), max: 60 }, { k: 'date', label: tt('ex_date'), type: 'date' }, { k: 'time', label: tt('ex_time'), type: 'time' }]}
        onAdd={(v) => !!v.subject && isDay(v.date!) && items.length < 200 && set((x) => [...x, { id: newId(), subject: v.subject!, date: v.date!, time: v.time || undefined, kit: [] }])} />
    </ToolShell>
  );
}
