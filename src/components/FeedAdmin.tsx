import { Eye } from 'lucide-react';
import { useFeedEnabled } from '../hooks/useFeedEnabled';
import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';
import { ErrorState, Spinner } from './ui/Feedback';
import { TextAreaField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Moderation > Feed: confessions are checked here before anyone sees them. Text only: no author is shown. */
export function PendingConfessions() {
  const { toast } = useToast();
  const { m } = useModT();
  const feed = useFeedEnabled();
  const q = useAsync(() => api.feed.adminPending(), []);
  const [busy, setBusy] = useState<string | null>(null);
  async function decide(id: string, ok: boolean) {
    setBusy(id);
    try { await api.feed.adminDecide(id, ok); toast({ title: ok ? m('approved') : m('notApproved'), tone: 'success' }); q.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(null); }
  }
  const list = q.data ?? [];
  return (
    <section aria-label={m('confSection')} className="mb-6" data-testid="confession-queue">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{m('confCount', { n: q.error || !q.data ? '-' : list.length })}</h2>
      {feed !== null && <p className="mb-2 text-sm text-muted" data-testid="feed-state">{feed ? m('feedOn') : m('feedOff')}</p>}
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> : list.length === 0 ? <p className="text-sm text-muted">{m('nothingWaiting')}</p> : (
        <ul className="space-y-3">
          {list.map((c) => {
            const hours = Math.floor((Date.now() - new Date(c.created_at).getTime()) / 3_600_000);
            return (
              <li key={c.id} className="card space-y-2 break-words p-4" aria-label={m('confOne')}>
                <p className="whitespace-pre-line text-[0.9375rem]">{c.body}</p>
                <p className="text-[0.8125rem] text-muted">{m('rules', { h: hours })}</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" loading={busy === c.id} onClick={() => void decide(c.id, true)}>{m('approve')}</Button>
                  <Button size="sm" disabled={busy === c.id} onClick={() => void decide(c.id, false)}>{m('reject')}</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** For a REPORTED confession only: a written reason is required, and the look-up is logged. */
export function RevealAuthor({ postId }: { postId: string }) {
  const { toast } = useToast();
  const { m } = useModT();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState<{ author_id: string; author_name: string } | null>(null);
  // closing mid-request would throw the reason away if the look-up then fails
  const close = () => { if (!busy) setOpen(false); };
  async function go() {
    setBusy(true);
    try { setWho(await api.feed.adminReveal(postId, note)); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(false); }
  }
  return (
    <>
      <Button size="sm" variant="secondary" icon={<Eye className="h-4 w-4" aria-hidden />} onClick={() => { setNote(''); setWho(null); setOpen(true); }}>{m('whoBtn')}</Button>
      <Modal open={open} onClose={close} title={m('whoTitle')}>
        {who ? (
          <p className="text-[0.9375rem]" data-testid="revealed">{m('writtenBy')} <b>{who.author_name}</b>{m('logged')}</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">{m('anonNote')}</p>
            <TextAreaField label={m('whyKnow')} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={close}>{who ? m('close') : m('cancel')}</Button>
          {!who && <Button variant="danger" loading={busy} disabled={note.trim().length < 10} onClick={() => void go()}>{m('lookUp')}</Button>}
        </div>
      </Modal>
    </>
  );
}
