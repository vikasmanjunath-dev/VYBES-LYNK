import { TextField } from '../components/ui/Field';
import { useAsync } from '../hooks/useAsync';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { useToolT } from '../hooks/useToolT';
import { api } from '../lib/api';
import { fmtMin, fromInput } from '../lib/timetable';
import { leaveBy, nextBus } from '../lib/tools/bus';
import { nextClass } from '../lib/tools/today';
import { Empty, Form, List, newId, Row, Stat, ToolShell, useTool } from './kit';

interface Data { travel: number; routes: { id: string; name: string; times: number[] }[] }

export default function BusTool() {
  const tt = useToolT();
  useMinuteTick();
  const [d, set] = useTool<Data>('bus', { travel: 0, routes: [] });
  const tables = useAsync(() => api.timetable.get(), []);
  const nc = nextClass(tables.data?.slots ?? []);
  const now = new Date();
  const min = now.getHours() * 60 + now.getMinutes();
  return (
    <ToolShell title="bus_title" sub="bus_sub">
      <TextField label={tt('bus_travel')} type="number" min={0} value={d.travel || ''} onChange={(e) => set({ ...d, travel: Math.min(600, Math.max(0, Number(e.target.value))) })} />
      {nc && d.travel > 0 && <Stat>{tt('bus_leave', { t: fmtMin(leaveBy(nc.slot.start, d.travel)) })}</Stat>}
      <Empty when={!d.routes.length} />
      <List>
        {d.routes.map((r) => {
          const n = nextBus(r.times, min);
          return (
            <Row key={r.id} title={r.name} note={n ? tt(n.tomorrow ? 'bus_tomorrow' : 'bus_next', { t: fmtMin(n.time) }) : tt('bus_none')} onDel={() => set({ ...d, routes: d.routes.filter((x) => x.id !== r.id) })}>
              <div className="flex w-full flex-wrap gap-1">{r.times.map((t) => <button key={t} type="button" aria-label={`${tt('remove')} ${fmtMin(t)}`} onClick={() => set({ ...d, routes: d.routes.map((x) => (x.id === r.id ? { ...x, times: x.times.filter((y) => y !== t) } : x)) })} className="hit44 rounded-full bg-accent/10 px-3 py-1 text-[0.8125rem] text-accent">{fmtMin(t)} ×</button>)}</div>
              <Form cta={tt('bus_addtime')} fields={[{ k: 'time', label: tt('bus_time'), type: 'time' }]} onAdd={(v) => {
                const t = fromInput(v.time!);
                return t !== null && r.times.length < 100 && set({ ...d, routes: d.routes.map((x) => (x.id === r.id ? { ...x, times: [...new Set([...x.times, t])].sort((a, b) => a - b) } : x)) });
              }} />
            </Row>
          );
        })}
      </List>
      <Form fields={[{ k: 'name', label: tt('bus_route'), max: 60 }]} onAdd={(v) => !!v.name && d.routes.length < 30 && set({ ...d, routes: [...d.routes, { id: newId(), name: v.name!, times: [] }] })} />
    </ToolShell>
  );
}
