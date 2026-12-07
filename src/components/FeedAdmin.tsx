import { Eye } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Button } from './ui/Button';
import { TextAreaField } from './ui/Field';
import { Modal } from './ui/Modal';

/** Moderation > Feed: confessions are checked here before anyone sees them. Text only: no author is shown. */
export function PendingConfessions() {
  const { toast } = useToast();
  const q = useAsync(() => api.feed.adminPending(), []);
  const [busy, setBusy] = useState<string | null>(null);
  async function decide(id: string, ok: boolean) {
    setBusy(id);
    try { await api.feed.adminDecide(id, ok); toast({ title: ok ? 'Approved' : 'Not approved', tone: 'success' }); q.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(null); }
  }
  const list = q.data ?? [];
  return (
    <section aria-label="Confessions waiting for a check" className="mb-6" data-testid="confession-queue">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">Confessions waiting ({list.length})</h2>
      {list.length === 0 ? <p className="text-sm text-muted">Nothing waiting.</p> : (
        <ul className="space-y-3">
          {list.map((c) => {
            const hours = Math.floor((Date.now() - new Date(c.created_at).getTime()) / 3_600_000);
            return (
              <li key={c.id} className="card space-y-2 p-4" aria-label="Confession waiting for a check">
                <p className="whitespace-pre-line text-[0.9375rem]">{c.body}</p>
                <p className="text-[0.8125rem] text-muted">{hours}h ago. Approve only if it is kind, true to life and names nobody. Reject threats, bullying, identifiable people, sexual content and anything unsafe.</p>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" loading={busy === c.id} onClick={() => void decide(c.id, true)}>Approve</Button>
                  <Button size="sm" disabled={busy === c.id} onClick={() => void decide(c.id, false)}>Reject</Button>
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
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState<{ author_id: string; author_name: string } | null>(null);
  async function go() {
    setBusy(true);
    try { setWho(await api.feed.adminReveal(postId, note)); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(false); }
  }
  return (
    <>
      <Button size="sm" variant="secondary" icon={<Eye className="h-4 w-4" aria-hidden />} onClick={() => { setNote(''); setWho(null); setOpen(true); }}>Who wrote it</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Who wrote this confession?">
        {who ? (
          <p className="text-[0.9375rem]" data-testid="revealed">Written by <b>{who.author_name}</b>. This look-up was logged.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Confessions are anonymous. Only look this up to deal with a real safety or harassment problem. Your reason and your name are logged.</p>
            <TextAreaField label="Why do you need to know? (at least 10 characters)" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>{who ? 'Close' : 'Cancel'}</Button>
          {!who && <Button variant="danger" loading={busy} disabled={note.trim().length < 10} onClick={() => void go()}>Look up and log</Button>}
        </div>
      </Modal>
    </>
  );
}
