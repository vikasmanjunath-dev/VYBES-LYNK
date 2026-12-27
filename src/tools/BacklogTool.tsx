import { useToolT } from '../hooks/useToolT';
import { isDay } from '../lib/tools/dates';
import { Form, List, newId, Row, Stat, Tick, ToolShell, useTool } from './kit';

interface Backlog { id: string; subject: string; sem: number; attempts: number; date?: string; cleared: boolean }

export default function BacklogTool() {
  const tt = useToolT();
  const [items, set] = useTool<Backlog[]>('backlog', []);
  const put = (b: Backlog) => set(items.map((x) => (x.id === b.id ? b : x)));
  const group = (cleared: boolean) => (
    <List>{items.filter((x) => x.cleared === cleared).map((b) => (
      <Row key={b.id} title={b.subject} note={`${tt('bl_sem')} ${b.sem} · ${tt('bl_attempts')}: ${b.attempts}${b.date ? ` · ${tt('bl_next')}: ${b.date}` : ''}`} onDel={() => set(items.filter((x) => x.id !== b.id))}>
        <Tick label={tt('bl_cleared')} checked={b.cleared} onChange={() => put({ ...b, cleared: !b.cleared })} />
      </Row>
    ))}</List>
  );
  return (
    <ToolShell title="bl_title" sub="bl_sub">
      <Stat>{tt('bl_active', { n: items.filter((x) => !x.cleared).length })}</Stat>
      {group(false)}
      {items.some((x) => x.cleared) && <><h2 className="text-title3">{tt('bl_cleared')}</h2>{group(true)}</>}
      <Form fields={[{ k: 'subject', label: tt('att_subject'), max: 60 }, { k: 'sem', label: tt('bl_sem'), type: 'number' }, { k: 'attempts', label: tt('bl_attempts'), type: 'number', init: '1' }, { k: 'date', label: tt('bl_next'), type: 'date' }]} onAdd={(v) => {
        const sem = Number(v.sem), attempts = Number(v.attempts);
        return !!v.subject && sem >= 1 && sem <= 12 && attempts >= 0 && attempts <= 20 && items.length < 200 && set([...items, { id: newId(), subject: v.subject, sem, attempts, date: isDay(v.date!) ? v.date : undefined, cleared: false }]);
      }} />
    </ToolShell>
  );
}
