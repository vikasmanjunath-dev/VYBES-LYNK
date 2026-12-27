import { useState } from 'react';
import { TextField } from '../components/ui/Field';
import { ErrorState } from '../components/ui/Feedback';
import { useAsync } from '../hooks/useAsync';
import { useToolT } from '../hooks/useToolT';
import { api } from '../lib/api';
import { dayName, fmtRange } from '../lib/timetable';
import type { Subject } from '../lib/tools/attendance';
import { fill } from '../lib/tools/studyPlan';
import type { Course } from '../lib/tools/syllabus';
import { List, Row, ToolShell, useTool } from './kit';

export default function StudyPlanTool() {
  const tt = useToolT();
  const [att] = useTool<{ subjects: Subject[] }>('attendance', { subjects: [] });
  const [courses] = useTool<Course[]>('syllabus', []);
  const [per, setPer] = useState(2);
  const tables = useAsync(() => api.timetable.get(), []);
  const subjects = att.subjects.length ? att.subjects.map((s) => s.name) : courses.map((c) => c.subject);
  const blocks = tables.data ? fill(tables.data.slots, subjects, per) : [];
  return (
    <ToolShell title="pl_title" sub="pl_sub">
      <TextField label={tt('pl_perday')} type="number" min={1} max={8} value={per} onChange={(e) => setPer(Math.min(8, Math.max(1, Number(e.target.value))))} />
      {tables.error && <ErrorState message={tables.error} onRetry={tables.reload} />}
      {!subjects.length && <p className="card p-4">{tt('pl_none')}</p>}
      <List>{blocks.map((b) => <Row key={`${b.day}-${b.start}`} title={b.subject} note={`${dayName(b.day)} ${fmtRange(b)}`} />)}</List>
    </ToolShell>
  );
}
