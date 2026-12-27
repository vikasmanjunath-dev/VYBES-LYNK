import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { useToolT } from '../hooks/useToolT';
import { inr, toPaise } from '../lib/tools/money';
import { overlaps, type Shift } from '../lib/tools/plan';
import { Empty, Form, List, newId, Row, Stat, Tick, ToolShell, useTool } from './kit';

interface Plan { id: string; name: string; tasks: { id: string; text: string; done: boolean }[]; costs: { id: string; item: string; planned: number; spent: number }[]; shifts: Shift[] }

export default function PlannerTool() {
  const tt = useToolT();
  const [plans, set] = useTool<Plan[]>('planner', []);
  const [open, setOpen] = useState('');
  const p = plans.find((x) => x.id === open);
  const put = (n: Plan) => set(plans.map((x) => (x.id === n.id ? n : x)));
  const sum = (k: 'planned' | 'spent') => inr(p?.costs.reduce((a, c) => a + c[k], 0) ?? 0);
  return (
    <ToolShell title="ep_title" sub="ep_sub">
      <Empty when={!plans.length} />
      <List>{plans.map((x) => (
        <Row key={x.id} title={x.name} onDel={() => set(plans.filter((y) => y.id !== x.id))}>
          <Button size="sm" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? '' : x.id)}>{tt('nc_open')}</Button>
        </Row>
      ))}</List>
      {p ? <>
        <h2 className="text-title3">{tt('ep_task')}</h2>
        <List>{p.tasks.map((t) => <Row key={t.id} title={t.text} onDel={() => put({ ...p, tasks: p.tasks.filter((y) => y.id !== t.id) })}><Tick label={tt('done')} checked={t.done} onChange={() => put({ ...p, tasks: p.tasks.map((y) => (y.id === t.id ? { ...y, done: !y.done } : y)) })} /></Row>)}</List>
        <Form cta={tt('ep_addtask')} fields={[{ k: 'text', label: tt('ep_task'), max: 200 }]} onAdd={(v) => !!v.text && p.tasks.length < 100 && put({ ...p, tasks: [...p.tasks, { id: newId(), text: v.text, done: false }] })} />
        <Stat>{tt('ep_planned')} {sum('planned')} · {tt('ep_spent')} {sum('spent')}</Stat>
        <List>{p.costs.map((c) => <Row key={c.id} title={c.item} note={`${inr(c.planned)} / ${inr(c.spent)}`} onDel={() => put({ ...p, costs: p.costs.filter((y) => y.id !== c.id) })} />)}</List>
        <Form cta={tt('ep_addcost')} fields={[{ k: 'item', label: tt('ep_item'), max: 80 }, { k: 'planned', label: tt('ep_planned_c'), type: 'number' }, { k: 'spent', label: tt('ep_spent_c'), type: 'number' }]}
          onAdd={(v) => !!v.item && p.costs.length < 100 && !!(toPaise(v.planned!) || toPaise(v.spent!)) && put({ ...p, costs: [...p.costs, { id: newId(), item: v.item, planned: toPaise(v.planned!) ?? 0, spent: toPaise(v.spent!) ?? 0 }] })} />
        <List>{p.shifts.map((s) => <Row key={s.id} title={s.who} note={`${s.start.replace('T', ' ')} - ${s.end.replace('T', ' ')}`} onDel={() => put({ ...p, shifts: p.shifts.filter((y) => y.id !== s.id) })} />)}</List>
        <p className="px-1 text-footnote text-muted">{tt('ep_clash')}</p>
        <Form cta={tt('ep_addshift')} fields={[{ k: 'who', label: tt('ep_who'), max: 60 }, { k: 'day', label: tt('ex_date'), type: 'date' }, { k: 'from', label: tt('ep_from'), type: 'time' }, { k: 'to', label: tt('ep_to'), type: 'time' }]} onAdd={(v) => {
          const s = { who: v.who!, start: `${v.day}T${v.from}`, end: `${v.day}T${v.to}` };
          return !!(v.who && v.day && v.from && v.to) && s.end > s.start && !overlaps(p.shifts, s) && p.shifts.length < 100 && put({ ...p, shifts: [...p.shifts, { ...s, id: newId() }] });
        }} />
      </> : <Form fields={[{ k: 'name', label: tt('ep_event'), max: 80 }]} onAdd={(v) => !!v.name && plans.length < 30 && set([...plans, { id: newId(), name: v.name, tasks: [], costs: [], shifts: [] }])} />}
    </ToolShell>
  );
}
