import { useState } from 'react';
import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { daysUntil, isDay } from '../lib/tools/dates';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

export default function PlacesTool() {
  const tt = useToolT();
  const [places, setPlaces] = useTool<{ id: string; name: string; block: string; floor: string; note: string }[]>('places', []);
  const [holidays, setHolidays] = useTool<{ id: string; name: string; date: string }[]>('holidays', []);
  const [q, setQ] = useState('');
  const n = q.trim().toLowerCase();
  const found = places.filter((p) => !n || `${p.name} ${p.block} ${p.note}`.toLowerCase().includes(n));
  const next = holidays.filter((h) => daysUntil(h.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <ToolShell title="pc_title" sub="pc_sub">
      {places.length > 0 && <TextField label={tt('pc_search')} type="search" value={q} onChange={(e) => setQ(e.target.value)} />}
      <Empty when={!places.length && !holidays.length} />
      <List>{found.map((p) => <Row key={p.id} title={p.name} note={[p.block, p.floor, p.note].filter(Boolean).join(' · ')} onDel={() => setPlaces(places.filter((x) => x.id !== p.id))} />)}</List>
      <Form fields={[{ k: 'name', label: tt('pc_name'), max: 80 }, { k: 'block', label: tt('pc_block'), max: 40 }, { k: 'floor', label: tt('pc_floor'), max: 20 }, { k: 'note', label: tt('pc_note'), max: 200 }]}
        onAdd={(v) => !!v.name && places.length < 200 && setPlaces([...places, { id: newId(), name: v.name, block: v.block!, floor: v.floor!, note: v.note! }])} />
      <h2 className="text-title3">{tt('pc_holidays')}</h2>
      <List>{next.map((h) => <Row key={h.id} title={h.name} note={`${h.date} · ${tt('pc_days', { n: daysUntil(h.date) })}`} onDel={() => setHolidays(holidays.filter((x) => x.id !== h.id))} />)}</List>
      <Form cta={tt('pc_addhol')} fields={[{ k: 'name', label: tt('pc_holiday'), max: 80 }, { k: 'date', label: tt('ex_date'), type: 'date' }]}
        onAdd={(v) => !!v.name && isDay(v.date!) && holidays.length < 100 && setHolidays([...holidays, { id: newId(), name: v.name, date: v.date! }])} />
    </ToolShell>
  );
}
