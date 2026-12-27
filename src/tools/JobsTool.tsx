import { useState } from 'react';
import { Segmented } from '../components/ui/Chip';
import { SelectField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { isDay } from '../lib/tools/dates';
import { sortJobs, STAGES, type Job } from '../lib/tools/jobs';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

export default function JobsTool() {
  const tt = useToolT();
  const [jobs, set] = useTool<Job[]>('jobs', []);
  const [filter, setFilter] = useState<Job['stage'] | 'all'>('all');
  const stages = STAGES.map((s) => [s, tt(`jb_st_${s}`)] as [string, string]);
  const shown = sortJobs(jobs).filter((j) => filter === 'all' || j.stage === filter);
  return (
    <ToolShell title="jb_title" sub="jb_sub">
      <Segmented scroll label={tt('jb_stage')} value={filter} onChange={setFilter} options={[{ value: 'all' as const, label: tt('jb_all') }, ...STAGES.map((s) => ({ value: s, label: tt(`jb_st_${s}`) }))]} />
      <Empty when={!shown.length} />
      <List>
        {shown.map((j) => (
          <Row key={j.id} title={j.company} note={[j.role, j.date, j.note].filter(Boolean).join(' · ')} onDel={() => set((a) => a.filter((x) => x.id !== j.id))}>
            <SelectField label={tt('jb_stage')} value={j.stage} onChange={(e) => set((a) => a.map((x) => (x.id === j.id ? { ...x, stage: e.target.value as Job['stage'] } : x)))}>{stages.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectField>
          </Row>
        ))}
      </List>
      <Form fields={[{ k: 'company', label: tt('jb_company'), max: 80 }, { k: 'role', label: tt('jb_role'), max: 80 }, { k: 'stage', label: tt('jb_stage'), type: 'select', options: stages }, { k: 'date', label: tt('jb_date'), type: 'date' }, { k: 'note', label: tt('jb_note') }]}
        onAdd={(v) => !!v.company && jobs.length < 200 && set((a) => [...a, { id: newId(), company: v.company!, role: v.role!, stage: v.stage as Job['stage'], date: isDay(v.date!) ? v.date : undefined, note: v.note! }])} />
    </ToolShell>
  );
}
