import { MessageSquareText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'new' | 'done';
const KIND = { bug: 'Broken', idea: 'Idea', other: 'Other' } as const;

/** Moderation > Feedback: notes people sent from their profile. Newest first; "Done" closes one. */
export function FeedbackInbox({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const [filter, setFilter] = useState<F>('new');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.feedback.adminList(filter), [filter]);
  async function done(id: string) {
    setBusy(id);
    try { await api.feedback.adminDone(id); toast({ title: 'Marked done', tone: 'success' }); q.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(null); }
  }
  return (
    <Page title="Moderation" subtitle="Bugs, ideas and notes from students." action={<Link to="/profile" className="text-sm font-bold text-accent hover:underline">Back</Link>}>
      {toggle}
      <div className="mb-4"><Segmented<F> label="Feedback status" value={filter} onChange={setFilter} options={[{ value: 'new', label: 'New' }, { value: 'done', label: 'Done' }]} /></div>
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<MessageSquareText className="h-6 w-6" aria-hidden />} title="Nothing here">No feedback in this list.</EmptyState> : (
          <ul className="space-y-3" data-testid="feedback-inbox">
            {(q.data ?? []).map((f) => (
              <li key={f.id} className="card space-y-2 p-4" aria-label={`Feedback from ${f.author_name}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-bold">{f.author_name}</span>
                  <span className="shrink-0 text-[0.8125rem] text-muted">{KIND[f.kind]}{f.page ? ` · ${f.page}` : ''} · {new Date(f.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                </div>
                <p className="whitespace-pre-line text-[0.9375rem]">{f.body}</p>
                {f.status === 'new' && <Button size="sm" loading={busy === f.id} onClick={() => void done(f.id)}>Done</Button>}
              </li>
            ))}
          </ul>
        )}
    </Page>
  );
}
