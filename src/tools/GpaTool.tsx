import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { cgpa, neededSgpa, sgpa, vtuPercent } from '../lib/tools/gpa';
import { Form, List, newId, Row, Stat, ToolShell, useTool } from './kit';

export interface GpaData { courses: { id: string; name: string; credits: number; points: number }[]; sems: { sem: number; sgpa: number; credits: number }[]; target: number; left?: number; offset?: number }

export default function GpaTool() {
  const tt = useToolT();
  const [d, set] = useTool<GpaData>('gpa', { courses: [], sems: [], target: 0 });
  const offset = d.offset ?? 0.75;
  const s = sgpa(d.courses), c = cgpa(d.sems);
  const need = neededSgpa(d.sems, d.target, d.left ?? 0);
  const num = (k: 'target' | 'left' | 'offset') => (e: { target: { value: string } }) => set({ ...d, [k]: Number(e.target.value) });
  return (
    <ToolShell title="gpa_title" sub="gpa_sub">
      {s !== null && <Stat>{tt('gpa_sgpa')}: {s}</Stat>}
      <List>{d.courses.map((x) => <Row key={x.id} title={x.name} note={`${tt('gpa_credits')}: ${x.credits}, ${tt('gpa_points')}: ${x.points}`} onDel={() => set({ ...d, courses: d.courses.filter((y) => y.id !== x.id) })} />)}</List>
      <Form fields={[{ k: 'name', label: tt('gpa_course'), max: 60 }, { k: 'credits', label: tt('gpa_credits'), type: 'number' }, { k: 'points', label: tt('gpa_points'), type: 'number' }]} onAdd={(v) => {
        const credits = Number(v.credits), points = Number(v.points);
        if (!v.name || !(credits > 0 && credits <= 40) || !v.points || !(points >= 0 && points <= 10) || d.courses.length >= 200) return false;
        return set({ ...d, courses: [...d.courses, { id: newId(), name: v.name, credits, points }] });
      }} />
      {c !== null && <Stat>{tt('gpa_cgpa')}: {c}. {tt('gpa_pct', { p: vtuPercent(c, offset) })}</Stat>}
      <List>{d.sems.map((x) => <Row key={x.sem} title={`${tt('gpa_sem')} ${x.sem}`} note={`${tt('gpa_sgpa')}: ${x.sgpa}, ${tt('gpa_credits')}: ${x.credits}`} onDel={() => set({ ...d, sems: d.sems.filter((y) => y.sem !== x.sem) })} />)}</List>
      <Form fields={[{ k: 'sem', label: tt('gpa_sem'), type: 'number' }, { k: 'sgpa', label: tt('gpa_sgpa'), type: 'number' }, { k: 'sc', label: tt('gpa_sem_credits'), type: 'number' }]} onAdd={(v) => {
        const sem = Number(v.sem), g = Number(v.sgpa), credits = Number(v.sc);
        if (!(Number.isInteger(sem) && sem >= 1 && sem <= 12) || !v.sgpa || !(g >= 0 && g <= 10) || !(credits > 0 && credits <= 60)) return false;
        return set({ ...d, sems: [...d.sems.filter((y) => y.sem !== sem), { sem, sgpa: g, credits }].sort((a, b) => a.sem - b.sem) });
      }} />
      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <TextField label={tt('gpa_target')} type="number" value={d.target || ''} onChange={num('target')} />
        <TextField label={tt('gpa_left')} type="number" value={d.left || ''} onChange={num('left')} />
        <TextField label={tt('gpa_offset')} type="number" step="0.05" value={offset} onChange={num('offset')} />
        {d.target > 0 && (d.left ?? 0) > 0 && <p role="status" className="sm:col-span-3">{need === null ? tt('gpa_unreach') : tt('gpa_need', { n: need })}</p>}
      </div>
      <p className="px-1 text-footnote text-muted">{tt('gpa_formula', { o: offset })}</p>
    </ToolShell>
  );
}
