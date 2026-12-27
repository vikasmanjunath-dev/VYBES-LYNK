import { readSession } from '../lib/sessionState';
import { FreeNow } from '../components/FreeNow';
import { isString } from '../hooks/useSessionState';
import { useGroupUnread } from '../hooks/useGroupUnread';
import { useState, lazy, Suspense } from 'react';
import { arrangeConnections, loadStars, toggleStar } from '../lib/connectionList';
import { MEMBER_SEARCH_FROM } from '../lib/circles';
import { DailyPrompt } from '../components/DailyPrompt';
import { ModeratorCard } from '../components/ModeratorCard';
import { SayHi } from '../components/SayHi';
import { isNewConnection } from '../lib/newConnection';
import { RequestAge } from '../components/RequestAge';
import { oldestFirst } from '../lib/requestAge';
import { connectionsLeft } from '../lib/circleGoal';
import { VibeQuiz } from '../components/VibeQuiz';
import { Roll } from '../lib/motion';
import { Bell, MapPin, MessageCircle, Search, Users, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ForYou } from '../components/ForYou';
import { WeeklyDigest } from '../components/WeeklyDigest';
import { ProfileNudge } from '../components/ProfileNudge';
import { ClubNotices } from '../components/ClubNotices';
import { EventsSoon } from '../components/EventsSoon';
import { Page, Section } from '../components/layout/Page';
import { metaLine } from '../components/PersonCard';
import { RelationActions } from '../components/RelationActions';
import { SafetyActions } from '../components/SafetyActions';
import { Avatar } from '../components/ui/Avatar';
import { ButtonLink } from '../components/ui/Button';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { api } from '../lib/api';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useT } from '../hooks/useT';
import { InviteButton } from '../components/InviteButton';
import { useActivity } from '../hooks/useActivity';

function greetingKey() {
  const h = new Date().getHours();
  return h < 5 ? 'dh.night' : h < 12 ? 'dh.morning' : h < 17 ? 'dh.noon' : 'dh.evening';
}

const DueToday = lazy(() => import('../components/DueToday').then((m) => ({ default: m.DueToday })));

export default function DashboardPage() {
  const { t } = useT();
  const [who, setWho] = useState('');
  const [stars, setStars] = useState<Set<string> | null>(null);
  const { profile, userId } = useAuth();
  const starred = stars ?? loadStars(userId ?? '');
  const { unseen } = useActivity(userId);
  const social = useSocial();
  const active = useLiveQuery(() => api.presence.activeCount(), [], { poll: { activeMs: 30_000, idleMs: 120_000, idleAfterMs: 120_000 } });

  const [quizSkipped, setQuizSkipped] = useState(() => { try { return localStorage.getItem(`vl-quiz-skip:${userId}`) === '1'; } catch { return false; } });
  const gu = useGroupUnread();
  const inboxCount = social.incoming.length + Object.values(social.unread).filter((n) => n > 0).length + gu.groups.length;
  const activeCount = active.data ?? 0;
  const first = profile?.full_name.split(' ')[0] ?? 'there';

  const goalLeft = connectionsLeft(social.connected.length);
  return (
    <Page title={`${t(greetingKey())}, ${first}`} subtitle={t('dh.sub')}
      action={<Link to="/inbox" aria-label={inboxCount ? t('dh.inboxN').replace('{n}', String(inboxCount)) : t('dh.inbox')} className="hit44 relative grid h-10 w-10 place-items-center rounded-full text-accent hover:bg-accent/10"><Bell className="h-6 w-6" aria-hidden />{inboxCount > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-[rgb(var(--badge))] px-1 text-[0.75rem] font-bold text-white">{inboxCount}</span>}</Link>}>
      <ModeratorCard />
      <section aria-label={t('ui.pulse')} className="card p-5">
        <div className="flex items-center gap-2 text-ok">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
          </span>
          <p className="text-[0.8125rem] font-semibold uppercase tracking-wide">{t('dh.active')}</p>
        </div>
        <p className="mt-1 flex items-baseline gap-2 text-[3.5rem] font-bold leading-none tracking-[-0.03em]" data-testid="active-count" aria-live="polite">
          {active.loading && active.data === null ? '–' : <Roll value={activeCount} />}
          <span className="text-[1.0625rem] font-medium tracking-normal text-muted">{t(activeCount === 1 ? 'dh.person' : 'dh.people')}</span>
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link to="/find" className="block"><span className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-grad px-4 text-[1.0625rem] font-semibold text-white transition active:scale-[.97]"><Search className="h-[18px] w-[18px]" aria-hidden />{t('dh.find')}</span></Link>
          <Link to="/map" className="block"><span className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-accent/12 px-4 text-[1.0625rem] font-semibold text-accent transition active:scale-[.97]"><MapPin className="h-[18px] w-[18px]" aria-hidden />{t('dh.map')}</span></Link>
        </div>
        <Link to="/search" className="mt-2 flex min-h-[44px] items-center justify-center text-center text-[0.9375rem] font-semibold text-accent"><span><Search className="mr-2 inline h-4 w-4 align-[-3px]" aria-hidden />{t('dash.search')}</span></Link>
        <Suspense fallback={null}><DueToday /></Suspense>
        <Link to="/tools" className="flex min-h-[44px] items-center justify-center text-[0.9375rem] font-semibold text-accent">{t('nav.tools')}</Link>
        <Link to="/activity" className="flex min-h-[44px] items-center justify-center gap-2 text-[0.9375rem] font-semibold text-accent"><Bell className="h-4 w-4" aria-hidden />{t('act.title')}{unseen > 0 && <span className="rounded-full bg-grad px-2 py-0.5 text-[0.75rem] text-white" data-testid="activity-unseen">{unseen > 9 ? '9+' : unseen}</span>}</Link>
      </section>
      <ProfileNudge />
      <SayHi />
      <FreeNow people={social.connected.map((c) => {
        const id = c.requester_id === userId ? c.receiver_id : c.requester_id;
        return { id, name: social.people[id]?.full_name ?? t('ts.student'), avatar: social.people[id]?.avatar_url };
      })} />
      {profile && profile.interests.length === 0 && profile.vibes.length === 0 && !quizSkipped && (
        <div className="mt-4"><VibeQuiz onDone={() => { try { localStorage.setItem(`vl-quiz-skip:${userId}`, '1'); } catch { /* ignore */ } setQuizSkipped(true); }} /></div>
      )}
      <DailyPrompt />
      <EventsSoon />
      <ClubNotices />
      <WeeklyDigest />
      {active.error && <div className="mt-3"><ErrorState message={active.error} onRetry={active.reload} /></div>}

      {social.error && <div className="mt-5"><ErrorState message={social.error} onRetry={() => void social.reload()} /></div>}

      <Section title={t('dash.pending')} count={social.incoming.length} id="pending-heading">
        {social.loading ? <CardSkeletons count={2} /> : social.incoming.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" aria-hidden />} title={t('dh.noPending')}>{t('dh.noPendingHint')}</EmptyState>
        ) : (
          <ul className="card rows overflow-hidden" data-testid="pending-list">
            {oldestFirst(social.incoming).map((c) => {
              const p = social.people[c.requester_id];
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 p-4">
                  <Link to={`/u/${c.requester_id}`} className="flex min-w-[12rem] flex-1 items-center gap-3">
                    <Avatar name={p?.full_name ?? '?'} id={c.requester_id} url={p?.avatar_url} />
                    <span className="min-w-0">
                      <span className="block truncate text-[1.0625rem] font-semibold">{p?.full_name ?? t('ts.student')}</span>
                      {p && <span className="block truncate text-[0.8125rem] text-muted">{metaLine(p, t)}</span>}
                      <RequestAge sentAt={c.updated_at} />
                    </span>
                  </Link>
                  <RelationActions person={{ id: c.requester_id, full_name: p?.full_name ?? t('ts.thisStudent') }} size="sm" />
                  <SafetyActions person={{ id: c.requester_id, full_name: p?.full_name ?? t('ts.thisStudent') }} />
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title={t('dash.suggestions')} id="suggestions-heading">
        <ForYou max={3} compact />
        <div className="mt-3 flex justify-end"><Link to="/find?tab=foryou" className="-mb-2 inline-flex min-h-11 items-center px-1 text-[0.9375rem] font-semibold text-accent hover:underline">{t('dh.more')}</Link></div>
      </Section>

      <Section title={t('dash.connections')} count={social.connected.length} id="connections-heading">
        {social.loading ? <CardSkeletons count={2} /> : social.connected.length === 0 ? (
          <EmptyState title={t('dh.noConn')} action={<div className="flex flex-wrap justify-center gap-2"><ButtonLink to="/find" variant="primary" size="sm">{t('dh.find')}</ButtonLink><InviteButton /></div>}>
            {t('dh.noConnHint')}
          </EmptyState>
        ) : (
          <>
          {social.connected.length >= MEMBER_SEARCH_FROM && (
            <>
              <label className="sr-only" htmlFor="connection-search">{t('dash.findConnection')}</label>
              <input id="connection-search" type="search" maxLength={80} className="input mb-2 min-h-11 w-full" placeholder={t('dash.findConnection')} value={who} onChange={(e) => setWho(e.target.value)} />
            </>
          )}
          <ul className="card rows overflow-hidden" data-testid="connections-list">
            {arrangeConnections(social.connected, (c) => (c.requester_id === userId ? c.receiver_id : c.requester_id), (id) => social.people[id]?.full_name ?? '', social.unread, who, starred).map((c) => {
              const otherId = c.requester_id === userId ? c.receiver_id : c.requester_id;
              const p = social.people[otherId];
              return (
                <li key={c.id} className="flex items-center gap-2 p-3">
                  <Link to={`/u/${otherId}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg transition-colors hover:text-accent">
                    <Avatar name={p?.full_name ?? '?'} id={otherId} url={p?.avatar_url} pulse={Date.now() - new Date(c.updated_at).getTime() < 10_000} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[1.0625rem] font-semibold">{p?.full_name ?? t('ts.student')}</span>
                      {p && <span className="block truncate text-[0.8125rem] text-muted">{metaLine(p, t)}</span>}
                      {isNewConnection(c.updated_at) && <span data-testid="new-connection" className="block text-[0.8125rem] font-semibold text-accent">{t('dh.newConn')}</span>}
                      {readSession(`draft:chat:${otherId}`, '', isString).trim() && <span data-testid="draft-mark" className="block text-[0.8125rem] font-semibold text-accent">{t('dh.draft')}</span>}
                    </span>
                  </Link>
                  <button type="button" aria-pressed={starred.has(otherId)} aria-label={t('dh.star').replace('{name}', () => p?.full_name ?? t('ts.student'))} onClick={() => setStars(toggleStar(userId ?? '', otherId))}
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${starred.has(otherId) ? 'text-accent' : 'text-muted'}`}>
                    <Star className={`h-5 w-5 ${starred.has(otherId) ? 'fill-current' : ''}`} aria-hidden />
                  </button>
                  <Link to={`/chat/${otherId}`} aria-label={t(social.unread[otherId] ? 'dh.msgN' : 'dh.msg').replace('{n}', String(social.unread[otherId] ?? 0)).replace('{name}', () => p?.full_name ?? t('ts.student'))}
                    className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent/12 text-accent transition active:scale-90 hover:bg-accent/15">
                    <MessageCircle className="h-5 w-5" aria-hidden />
                    {!!social.unread[otherId] && (
                      <span aria-hidden data-testid="unread-badge" className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[rgb(var(--badge))] px-1 text-[0.6875rem] font-bold text-white">{social.unread[otherId]}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {goalLeft !== null && !who && (
            <Link to="/find?tab=foryou" className="mt-2 flex min-h-11 items-center px-1 text-[0.9375rem] font-semibold text-accent" data-testid="circle-goal">{t('dh.goal').replace('{n}', String(goalLeft))}</Link>
          )}
          </>
        )}
      </Section>
    </Page>
  );
}
