import { deviceLocale } from '../lib/badgeText';
import { localeTag } from '../lib/i18n';
import { MessageSquareText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'new' | 'done';

/** Moderation > Feedback: notes people sent from their profile. Newest first; "Done" closes one. */
export function FeedbackInbox({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const { m } = useModT();
  const [filter, setFilter] = useState<F>('new');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.feedback.adminList(filter), [filter]);
  async function done(id: string) {
    setBusy(id);
    try { await api.feedback.adminDone(id); toast({ title: m('markedDone'), tone: 'success' }); q.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(null); }
  }
  return (
    <Page title={m('title')} subtitle={m('fbSub')} action={<Link to="/profile" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-bold text-accent hover:underline">{m('back')}</Link>}>
      {toggle}
      <div className="mb-4"><Segmented<F> label={m('fbStatus')} value={filter} onChange={setFilter} options={[{ value: 'new', label: m('new') }, { value: 'done', label: m('doneTab') }]} /></div>
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<MessageSquareText className="h-6 w-6" aria-hidden />} title={m('nothing')}>{m('noFeedback')}</EmptyState> : (
          <ul className="space-y-3" data-testid="feedback-inbox">
            {(q.data ?? []).map((f) => (
              <li key={f.id} className="card space-y-2 break-words p-4" aria-label={m('fbFrom', { name: f.author_name })}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-bold">{f.author_name}</span>
                  <span className="min-w-0 text-right text-[0.8125rem] text-muted">{m(f.kind)}{f.page ? ` · ${f.page}` : ''} · {new Date(f.created_at).toLocaleDateString(localeTag() ?? deviceLocale(), { day: 'numeric', month: 'short' })}</span>
                </div>
                <p className="whitespace-pre-line text-[0.9375rem]">{f.body}</p>
                {f.status === 'new' && <Button size="sm" loading={busy === f.id} onClick={() => void done(f.id)}>{m('doneTab')}</Button>}
              </li>
            ))}
          </ul>
        )}
    </Page>
  );
}
