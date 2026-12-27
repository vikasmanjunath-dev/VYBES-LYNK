import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { clashes } from '../lib/tools/clash';
import { loadTool } from '../lib/tools/store';

/** A warning only: RSVP is unaffected, and it stays silent when the timetable cannot be read. */
export function ClashNote({ event }: { event: { starts_at: string; ends_at: string | null } }) {
  const uid = useAuth().userId;
  const { t } = useT();
  const tables = useAsync(() => api.timetable.get(), []);
  const found = clashes(event, tables.data?.slots ?? [], uid ? loadTool<{ subject: string; date: string; time?: string }[]>(uid, 'exams', []) : []);
  if (!found.length) return null;
  return <ul role="note" className="rounded-xl bg-danger/[0.08] p-3 text-[0.875rem] font-medium text-danger">{found.map((c, i) => <li key={i}>{t(c.kind === 'class' ? 'ev.clashClass' : 'ev.clashExam')}: {c.label}</li>)}</ul>;
}
