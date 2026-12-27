import { useState } from 'react';
import { SelectField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { daysUntil, isoDay } from '../lib/tools/dates';
import { plan } from '../lib/tools/revision';
import type { Course } from '../lib/tools/syllabus';
import type { Exam } from './ExamsTool';
import { List, Row, ToolShell, useTool } from './kit';

export default function RevisionTool() {
  const tt = useToolT();
  const [courses] = useTool<Course[]>('syllabus', []);
  const [exams] = useTool<Exam[]>('exams', []);
  const next = exams.filter((e) => daysUntil(e.date) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const [pick, setPick] = useState('');
  const exam = next.find((e) => e.id === pick) ?? next[0];
  const course = courses.find((c) => c.subject.trim().toLowerCase() === exam?.subject.trim().toLowerCase()) ?? courses[0];
  const days = exam && course ? plan(course.modules.map((m, i) => m.name || tt('sy_module', { n: i + 1 })), isoDay(), exam.date) : [];
  return (
    <ToolShell title="rv_title" sub="rv_sub">
      {!next.length || !courses.length ? <p className="card p-4">{tt('rv_none')}</p> : <SelectField label={tt('rv_pick')} value={exam?.id} onChange={(e) => setPick(e.target.value)}>{next.map((e) => <option key={e.id} value={e.id}>{e.subject} ({e.date})</option>)}</SelectField>}
      {exam && course && !days.length && <p>{tt('rv_noplan')}</p>}
      <List>{days.map((d) => <Row key={d.date} title={d.date} note={d.revision ? `${tt('rv_all')}: ${d.items.join(', ')}` : d.items.join(', ')} />)}</List>
    </ToolShell>
  );
}
