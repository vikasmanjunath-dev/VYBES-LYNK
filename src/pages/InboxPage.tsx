import { Bell, CalendarClock, Check, MessageCircle, ShieldAlert, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { EmptyState, Spinner } from '../components/ui/Feedback';
import { useSocial } from '../context/SocialContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { notifyPermission, requestNotify } from '../lib/browserNotify';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { useGroupUnread } from '../hooks/useGroupUnread';

const when = (iso: string) => new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** One place for everything waiting on you, built live from requests, chats, events you are going to, and your own verification. */
export default function InboxPage() {
  const { incoming, people, unread, respond } = useSocial();
  const { toast } = useToast();
  const events = useAsync(() => api.events.list({ scope: 'going' }, { limit: 20, offset: 0 }).catch(() => []), []);
  const ver = useAsync(() => api.verification.mine().catch(() => null), []);
  const [perm, setPerm] = useState(notifyPermission());
  const gu = useGroupUnread();
  const { t } = useT();
  const count = (n: number) => t(n === 1 ? 'inbox.newMsg' : 'inbox.newMsgs').replace('{n}', String(n));

  const soon = (events.data ?? []).filter((e) => e.phase === 'upcoming' && new Date(e.starts_at).getTime() - Date.now() < 48 * 3_600_000);
  const unreadList = Object.entries(unread).filter(([, n]) => n > 0);
  const nothing = !incoming.length && !unreadList.length && !gu.groups.length && !soon.length && ver.data?.verification !== 'none';

  async function answer(id: string, accept: boolean) {
    try { await respond(id, accept); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
  }

  return (
    <Page title={t('inbox.title')} subtitle={t('inbox.sub')}
      action={perm === 'default' ? <Button size="sm" icon={<Bell className="h-4 w-4" aria-hidden />} onClick={async () => setPerm(await requestNotify())}>{t('inbox.alert')}</Button> : undefined}>
      {events.loading && !events.data && ver.loading ? <Spinner /> : nothing ? (
        <EmptyState icon={<Bell className="h-6 w-6" aria-hidden />} title={t('inbox.clear')}
          action={<Link to="/find" className="inline-flex min-h-11 items-center"><Button size="sm">{t('dh.find')}</Button></Link>}>{t('inbox.clearHint')}</EmptyState>
      ) : (
        <ul className="space-y-3" data-testid="inbox">
          {ver.data?.verification === 'none' && (
            <li className="card flex items-center gap-3 p-4">
              <ShieldAlert className="h-6 w-6 shrink-0 text-danger" aria-hidden />
              <p className="flex-1 text-sm"><b>{t('inbox.verifyB')}</b> {t('inbox.verifyT')}</p>
              <Link to="/profile#verification-heading"><Button size="sm">{t('inbox.verify')}</Button></Link>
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
              <p className="min-w-0 flex-1 truncate text-sm"><UserPlus className="mr-1 inline h-4 w-4 text-accent" aria-hidden /><b>{p?.full_name ?? 'Someone'}</b> {t('inbox.wants')}</p>
              <Button size="sm" variant="primary" aria-label={t('inbox.accept')} icon={<Check className="h-4 w-4" aria-hidden />} onClick={() => void answer(c.id, true)} />
              <Button size="sm" aria-label={t('inbox.decline')} icon={<X className="h-4 w-4" aria-hidden />} onClick={() => void answer(c.id, false)} />
            </li>); })}
          {unreadList.map(([id, n]) => (
            <li key={id}><Link to={`/chat/${id}`} className="card flex items-center gap-3 p-4">
              <MessageCircle className="h-5 w-5 shrink-0 text-accent" aria-hidden />
              <span className="flex-1 truncate text-sm"><b>{people[id]?.full_name ?? 'Someone'}</b> · {count(n)}</span>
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
    </Page>
  );
}
