import { clearSent } from '../lib/sessionState';
import { Linkify } from '../lib/linkify';
import { deviceLocale } from '../lib/badgeText';
import { Megaphone, Pin, PinOff, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { ANNOUNCE_MAX } from '../lib/types';
import { Button } from './ui/Button';
import { ErrorState } from './ui/Feedback';
import { TextAreaField } from './ui/Field';

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'short' });

/** Short club notices for members (14 days). Owners and moderators of official clubs can post and pin. */
export function ClubAnnouncements({ circleId, canPost }: { circleId: string; canPost: boolean }) {
  const { toast } = useToast();
  const { t } = useT();
  const list = useAsync(() => api.clubs.announcements(circleId), [circleId]);
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);
  const items = list.data ?? [];
  if (!canPost && items.length === 0 && !list.error) return null;

  async function act(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await fn(); toast({ title: ok, tone: 'success' }); list.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-5" aria-labelledby="announce-heading" data-testid="announcements">
      <h2 id="announce-heading" className="mb-2 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><Megaphone className="h-4 w-4" aria-hidden /> {t('circle.announcements')}</h2>
      {list.error && <div className="mb-3"><ErrorState message={list.error} onRetry={list.reload} /></div>}
      {items.length > 0 ? (
        <ul className="card divide-y-[0.5px] divide-line">
          {items.map((a) => (
            <li key={a.id} className="flex items-start gap-3 p-3" data-testid="announcement">
              <div className="min-w-0 flex-1">
                {a.pinned && <p className="mb-0.5 inline-flex items-center gap-1 text-[0.8125rem] font-bold text-accent"><Pin className="h-3.5 w-3.5" aria-hidden /> {t('an.pinned')}</p>}
                <p className="whitespace-pre-line text-[1rem] leading-relaxed"><Linkify text={a.body} /></p>
                <p className="mt-1 text-[0.8125rem] text-muted">{a.author_name} · {dayLabel(a.created_at)}</p>
              </div>
              {a.can_delete && (
                <button type="button" disabled={busy} aria-label={t('an.deleteAria').replace('{t}', a.body.slice(0, 30))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger"
                  onClick={() => void act(() => api.clubs.deleteAnnouncement(a.id), t('an.deleted'))}><Trash2 className="h-5 w-5" aria-hidden /></button>
              )}
            </li>
          ))}
        </ul>
      ) : list.data && !list.error && <p className="card p-4 text-[0.9375rem] text-muted">{t('an.none')}</p>}
      {canPost && (
        <form className="card mt-3 space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); void act(async () => { await api.clubs.announce(circleId, body, pinned); setBody((now) => clearSent(now, body)); setPinned(false); }, t('an.posted')); }}>
          <TextAreaField label={t('an.new')} rows={3} value={body} maxLength={ANNOUNCE_MAX} onChange={(e) => setBody(e.target.value)} hint={t('an.hint').replace('{n}', String(ANNOUNCE_MAX))} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" aria-pressed={pinned} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-[0.9375rem] font-semibold text-accent" onClick={() => setPinned((v) => !v)}>
              {pinned ? <Pin className="h-4 w-4" aria-hidden /> : <PinOff className="h-4 w-4" aria-hidden />} {t(pinned ? 'an.pinnedTop' : 'an.pinTop')}
            </button>
            <Button type="submit" loading={busy} disabled={body.trim().length < 3}>{t('bd.ePost')}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
