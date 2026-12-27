import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { dueLabel, isDay } from '../lib/tools/dates';
import { fine } from '../lib/tools/library';
import { inr } from '../lib/tools/money';
import { Empty, Form, List, newId, Row, Tick, ToolShell, useTool } from './kit';

export default function LibraryTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ rate: number; books: { id: string; title: string; due: string; returned: boolean }[] }>('library', { rate: 1, books: [] });
  return (
    <ToolShell title="lb_title" sub="lb_sub">
      <TextField label={tt('lb_rate')} type="number" min={0} value={d.rate} onChange={(e) => set({ ...d, rate: Math.min(1000, Math.max(0, Number(e.target.value))) })} />
      <Empty when={!d.books.length} />
      <List>{d.books.map((b) => {
        const l = dueLabel(b.due), owed = fine(b.due, new Date(), d.rate);
        return (
          <Row key={b.id} title={b.title} note={`${b.due} · ${b.returned ? tt('lb_returned') : tt(l.key, { n: l.n })}${!b.returned && owed ? ` · ${tt('lb_fine', { n: inr(owed * 100) })}` : ''}`} onDel={() => set({ ...d, books: d.books.filter((x) => x.id !== b.id) })}>
            <Tick label={tt('lb_returned')} checked={b.returned} onChange={() => set({ ...d, books: d.books.map((x) => (x.id === b.id ? { ...x, returned: !x.returned } : x)) })} />
          </Row>
        );
      })}</List>
      <Form fields={[{ k: 'title', label: tt('lb_book'), max: 100 }, { k: 'due', label: tt('du_date'), type: 'date' }]} onAdd={(v) => !!v.title && isDay(v.due!) && d.books.length < 100 && set({ ...d, books: [...d.books, { id: newId(), title: v.title, due: v.due!, returned: false }] })} />
    </ToolShell>
  );
}
