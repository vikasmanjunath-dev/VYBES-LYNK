import { Bell, CalendarClock, Check, MessageCircle, ShieldAlert, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Avatar } from '../components/ui/Avatar';
import { Button, ButtonLink } from '../components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { useSocial } from '../context/SocialContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { notifyPermission, requestNotify } from '../lib/browserNotify';
import { useState, useRef } from 'react';
import { useT } from '../hooks/useT';
import { dateLocale } from '../lib/badgeText';
import { useGroupUnread } from '../hooks/useGroupUnread';

/** One place for everything waiting on you, built live from requests, chats, events you are going to, and your own verification. */
export default function InboxPage() {
  const { incoming, people, unread, respond, loading, error, reload } = useSocial();
  const { toast } = useToast();
  const events = useAsync(() => api.events.list({ scope: 'going' }, { limit: 20, offset: 0 }), []);
  const ver = useAsync(() => api.verification.mine(), []);
  const [perm, setPerm] = useState(notifyPermission());
  const gu = useGroupUnread();
  const { t, lang } = useT();
  const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(lang)[0], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const count = (n: number) => t(n === 1 ? 'inbox.newMsg' : 'inbox.newMsgs').replace('{n}', String(n));

  const soon = (events.data ?? []).filter((e) => e.phase === 'upcoming' && new Date(e.starts_at).getTime() - Date.now() < 48 * 3_600_000);
  const unreadList = Object.entries(unread).filter(([, n]) => n > 0);
  const nothing = !incoming.length && !unreadList.length && !gu.groups.length && !soon.length && ver.data?.verification !== 'none';

  // only the reminder to verify: say what else turns up here, and offer a next step
  const onlyVerify = !incoming.length && !unreadList.length && !gu.groups.length && !soon.length && ver.data?.verification === 'none';

  // "All clear" may only be said once every source has answered
  const pending = loading || (events.loading && !events.data) || (ver.loading && !ver.data) || gu.loading;
  const failed = error ?? events.error ?? ver.error ?? gu.error;
  const retry = () => { if (error) void reload(); events.reload(); ver.reload(); gu.reload(); };

  const [marking, setMarking] = useState(false);
  const [markFailed, setMarkFailed] = useState<string | null>(null);
  async function markAll() {
    setMarking(true); setMarkFailed(null);
    const done = await Promise.allSettled([
      ...unreadList.map(([id]) => api.chat.markRead(id)),
      ...gu.groups.map((g) => api.groupChat.markRead(g.scope, g.scope_id)),
    ]);
    const bad = done.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (bad) setMarkFailed(friendlyMessage(bad.reason));
    await reload(); gu.reload(); setMarking(false);
  }

  const answering = useRef(new Set<string>());   // a second tap (or Accept then Decline) must not answer twice
  async function answer(id: string, accept: boolean) {
    if (answering.current.has(id)) return;
    answering.current.add(id);
    try { await respond(id, accept); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { answering.current.delete(id); }
  }

  return (
    <Page title={t('inbox.title')} subtitle={t('inbox.sub')}
      action={perm === 'default' ? <Button size="sm" icon={<Bell className="h-4 w-4" aria-hidden />} onClick={async () => setPerm(await requestNotify())}>{t('inbox.alert')}</Button> : undefined}>
      {markFailed && <div className="mb-3"><ErrorState message={markFailed} onRetry={() => void markAll()} /></div>}
      {(unreadList.length > 0 || gu.groups.length > 0) && <div className="mb-2 flex justify-end"><Button size="sm" variant="ghost" className="!min-h-11" loading={marking} onClick={() => void markAll()}>{t('inbox.readAll')}</Button></div>}
      {failed && <div className="mb-3"><ErrorState message={failed} onRetry={retry} /></div>}
      {nothing && failed ? null : nothing && pending ? <Spinner /> : nothing ? (
        <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('inbox.clear')}
          action={<ButtonLink to="/find" size="sm">{t('dh.find')}</ButtonLink>}>{t('inbox.clearHint')}</EmptyState>
      ) : (
        <ul className="space-y-3" data-testid="inbox">
          {ver.data?.verification === 'none' && (
            <li className="card flex items-center gap-3 p-4">
              <ShieldAlert className="h-6 w-6 shrink-0 text-danger" aria-hidden />
              <p className="flex-1 text-sm"><b>{t('inbox.verifyB')}</b> {t('inbox.verifyT')}</p>
              <ButtonLink to="/profile#verification-heading" size="sm">{t('inbox.verify')}</ButtonLink>
            </li>
          )}
          {gu.groups.map((g) => (
            <li key={`${g.scope}:${g.scope_id}`}>
              <Link to={`/${g.scope === 'circle' ? 'circles' : g.scope === 'event' ? 'events' : 'teamups'}/${g.scope_id}`} className="card flex items-center gap-3 p-4">
                <MessageCircle className="h-6 w-6 shrink-0 text-accent" aria-hidden />
                <p className="min-w-0 flex-1 truncate text-sm"><b>{g.name}</b> · {count(g.unread)}</p>
              </Link>
            </li>
          ))}
          {incoming.map((c) => { const p = people[c.requester_id]; return (
            <li key={c.id} className="card flex items-center gap-3 p-4">
              <Avatar name={p?.full_name ?? '?'} id={c.requester_id} url={p?.avatar_url} size="sm" />
              <p className="min-w-0 flex-1 text-sm"><UserPlus className="mr-1 inline h-4 w-4 text-accent" aria-hidden /><Link to={`/u/${c.requester_id}`} className="-my-3 inline-block py-3 font-bold hover:text-accent">{p?.full_name ?? t('inbox.someone')}</Link> {t('inbox.wants')}
                {p && <span className="block truncate text-[0.8125rem] text-muted">{p.branch} · {t('find.s.year').replace('{n}', String(p.year))}</span>}</p>
              <Button size="sm" variant="primary" aria-label={t('inbox.accept')} icon={<Check className="h-4 w-4" aria-hidden />} onClick={() => void answer(c.id, true)} />
              <Button size="sm" aria-label={t('inbox.decline')} icon={<X className="h-4 w-4" aria-hidden />} onClick={() => void answer(c.id, false)} />
            </li>); })}
          {unreadList.map(([id, n]) => (
            <li key={id}><Link to={`/chat/${id}`} className="card flex items-center gap-3 p-4">
              <Avatar name={people[id]?.full_name ?? '?'} id={id} url={people[id]?.avatar_url} size="sm" />
              <span className="flex-1 truncate text-sm"><b>{people[id]?.full_name ?? t('inbox.someone')}</b> · {count(n)}</span>
            </Link></li>
          ))}
          {soon.map((e) => (
            <li key={e.id}><Link to={`/events/${e.id}`} className="card flex items-center gap-3 p-4">
              <CalendarClock className="h-5 w-5 shrink-0 text-accent" aria-hidden />
              <span className="flex-1 truncate text-sm"><b>{e.title}</b> · {when(e.starts_at)} · {e.venue}</span>
            </Link></li>
          ))}
        </ul>
      )}
      {onlyVerify && !pending && !failed && (
        <div className="mt-3">
          <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('inbox.clear')}
            action={<ButtonLink to="/find" size="sm">{t('dh.find')}</ButtonLink>}>{t('inbox.clearHint')}</EmptyState>
        </div>
      )}
    </Page>
  );
}
