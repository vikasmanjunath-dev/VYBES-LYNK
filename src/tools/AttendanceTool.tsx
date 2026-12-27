import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { dayName } from '../lib/timetable';
import { afterLeave, canSkip, clampMin, mustAttend, pct, type Subject } from '../lib/tools/attendance';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

export default function AttendanceTool() {
  const tt = useToolT();
  const [data, setData] = useTool<{ min: number; subjects: Subject[] }>('attendance', { min: 85, subjects: [] });
  const [undo, setUndo] = useTool<Subject | null>('attendance-undo', null);
  const min = clampMin(data.min);
  const put = (s: Subject) => setData((d) => ({ ...d, subjects: d.subjects.map((x) => (x.id === s.id ? s : x)) }));
  const mark = (s: Subject, present: number) => { setUndo(s); put({ ...s, held: s.held + 1, attended: s.attended + present }); };
  return (
    <ToolShell title="att_title" sub="att_sub">
      <TextField label={tt('att_min')} type="number" min={1} max={99} value={data.min || ''} onChange={(e) => setData({ ...data, min: Number(e.target.value) })} />
      <Empty when={!data.subjects.length} />
      <List>
        {data.subjects.map((s) => {
          const skip = canSkip(s.attended, s.held, min), need = mustAttend(s.attended, s.held, min);
          return (
            <Row key={s.id} title={s.name} onDel={() => setData((d) => ({ ...d, subjects: d.subjects.filter((x) => x.id !== s.id) }))}
              note={`${tt('att_pct')}: ${pct(s.attended, s.held)}% (${s.attended}/${s.held})\n${need ? tt('att_need', { n: need }) : skip ? tt('att_skip', { n: skip }) : tt('att_edge')}`}>
              <Button size="sm" onClick={() => mark(s, 1)}>{tt('att_present')}</Button>
              <Button size="sm" variant="danger" onClick={() => mark(s, 0)}>{tt('att_absent')}</Button>
              {undo?.id === s.id && <Button size="sm" variant="ghost" onClick={() => { put(undo); setUndo(null); }}>{tt('undo')}</Button>}
              <div role="group" aria-label={tt('att_days')} className="flex w-full flex-wrap gap-1">
                {[0, 1, 2, 3, 4, 5].map((d) => (
                  <button key={d} type="button" aria-pressed={s.days.includes(d)} onClick={() => put({ ...s, days: s.days.includes(d) ? s.days.filter((x) => x !== d) : [...s.days, d] })}
                    className="hit44 min-h-8 rounded-full px-2.5 text-[0.8125rem] text-muted aria-pressed:bg-accent/15 aria-pressed:font-semibold aria-pressed:text-accent">{dayName(d)}</button>
                ))}
              </div>
            </Row>
          );
        })}
      </List>
      <Leave subjects={data.subjects} min={min} />
      <Form fields={[{ k: 'name', label: tt('att_subject'), max: 60 }]} onAdd={(v) => !!v.name && data.subjects.length < 200 && setData((d) => ({ ...d, subjects: [...d.subjects, { id: newId(), name: v.name!, held: 0, attended: 0, days: [] }] }))} />
    </ToolShell>
  );
}

function Leave({ subjects, min }: { subjects: Subject[]; min: number }) {
  const tt = useToolT();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  if (!subjects.length) return null;
  const after = afterLeave(subjects, from, to, min);
  return (
    <details className="card p-4">
      <summary className="min-h-11 cursor-pointer font-semibold">{tt('lv_title')}</summary>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label={tt('lv_from')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label={tt('lv_to')} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {from && to && !after && <p role="alert">{tt('check')}</p>}
      {after?.map((a) => <p key={a.id}>{subjects.find((s) => s.id === a.id)?.name}: {tt('lv_after', { p: a.pct })}{a.under ? `. ${tt('lv_under')}` : ''}</p>)}
    </details>
  );
}
