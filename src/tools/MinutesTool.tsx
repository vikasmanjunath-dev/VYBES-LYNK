import { Button } from '../components/ui/Button';
import { useToast } from '../context/ToastContext';
import { useToolT } from '../hooks/useToolT';
import { shareOrCopy } from '../lib/share';
import { isDay, isoDay } from '../lib/tools/dates';
import { minutesText, type Meeting } from '../lib/tools/minutes';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export default function MinutesTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const [items, set] = useTool<Meeting[]>('minutes', []);
  const put = (m: Meeting) => set(items.map((x) => (x.id === m.id ? m : x)));
  const share = async (m: Meeting) => { const text = minutesText(m); if ((await shareOrCopy({ title: m.title, text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' }); };
  return (
    <ToolShell title="mn_title" sub="mn_sub">
      <Empty when={!items.length} />
      <List>{items.map((m) => (
        <Row key={m.id} title={m.title} note={`${m.date}${m.notes ? `\n${m.notes}` : ''}`} onDel={() => set(items.filter((x) => x.id !== m.id))}>
          <Button size="sm" onClick={() => void share(m)}>{tt('mn_share')}</Button>
          <div className="w-full">
            {m.actions.map((a) => <Tick key={a.id} label={`${a.what} (${[a.who, a.due].filter(Boolean).join(', ')})`} checked={a.done} onChange={() => put({ ...m, actions: m.actions.map((y) => (y.id === a.id ? { ...y, done: !y.done } : y)) })} />)}
            <details><summary className="min-h-11 cursor-pointer text-accent">{tt('mn_action')}</summary>
              <Form fields={[{ k: 'what', label: tt('mn_action'), max: 200 }, { k: 'who', label: tt('mn_who'), max: 60 }, { k: 'due', label: tt('mn_due'), type: 'date' }]}
                onAdd={(v) => !!v.what && m.actions.length < 50 && put({ ...m, actions: [...m.actions, { id: newId(), what: v.what, who: v.who!, due: v.due!, done: false }] })} />
            </details>
          </div>
        </Row>
      ))}</List>
      <Form fields={[{ k: 'title', label: tt('mn_head'), max: 100 }, { k: 'date', label: tt('ex_date'), type: 'date', init: isoDay() }, { k: 'notes', label: tt('mn_notes'), type: 'area', max: 5000 }]}
        onAdd={(v) => !!v.title && isDay(v.date!) && items.length < 100 && set([{ id: newId(), title: v.title, date: v.date!, notes: v.notes!, actions: [] }, ...items])} />
    </ToolShell>
  );
}
