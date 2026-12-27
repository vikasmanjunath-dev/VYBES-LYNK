import { ArrowLeft, BadgeCheck, CalendarDays, CalendarPlus, Crown, Flag, LogOut, Pencil, Shield, Users } from 'lucide-react';
import { VerifyMark } from '../components/VerifyMark';
import { CountdownChip } from '../components/CountdownChip';
import { useState } from 'react';
import { useT } from '../hooks/useT';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CircleEditor } from '../components/CircleEditor';
import { Page } from '../components/layout/Page';
import { MenuItem, MoreMenu } from '../components/SafetyActions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { TextAreaField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { ClubAnnouncements } from '../components/ClubAnnouncements';
import { ShareLink } from '../components/ShareLink';
import { GroupChat } from '../components/GroupChat';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useAsync } from '../hooks/useAsync';
import { whenText } from '../lib/events';
import { dateLocale } from '../lib/badgeText';
import { api } from '../lib/api';
import { icsFile, icsName, eventsToIcs } from '../lib/ics';
import { filterMembers, MEMBER_SEARCH_FROM, canManage, formatMeet, meetIsPast } from '../lib/circles';
import { friendlyMessage } from '../lib/errors';
import type { CircleMember } from '../lib/types';
import { useDownload } from '../hooks/useDownload';

const POLL = { activeMs: 45_000, idleMs: 180_000, idleAfterMs: 120_000 } as const;

export default function CirclePage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { t, lang } = useT();
  const download = useDownload();
  const circle = useLiveQuery(async () => ({ id, circle: await api.circles.get(id) }), [id], { poll: POLL });
  const loaded = circle.data?.id === id;   // false while the data on hand still belongs to another circle
  const c = loaded ? circle.data!.circle : null;
  const isMember = !!c?.is_member;
  const [who, setWho] = useState('');
  const membersKey = `${id}:${isMember}`;
  const members = useLiveQuery(async () => ({ key: membersKey, rows: isMember ? await api.circles.members(id) : ([] as CircleMember[]) }), [id, isMember], { poll: POLL });
  const membersLoaded = members.data?.key === membersKey;
  const memberRows = membersLoaded ? members.data!.rows : [];
  const officialQ = useAsync(() => api.clubs.official(), [id]);
  const isOfficial = (officialQ.data ?? []).some((x) => x.id === id);
  const clubEvents = useAsync(async () => ({ id, rows: await api.clubs.events(id) }), [id, isOfficial]);
  const eventsLoaded = clubEvents.data?.id === id;
  const eventRows = eventsLoaded ? clubEvents.data!.rows : [];
  const eventsError = eventsLoaded ? null : clubEvents.error;
  const admin = useAsync(() => api.moderation.amIAdmin().catch(() => false), []);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<'edit' | 'leave' | 'report' | null>(null);
  const [reason, setReason] = useState('');

  async function run(fn: () => Promise<void>, ok?: string) {
    setBusy(true);
    try { await fn(); if (ok) toast({ title: ok, tone: 'success' }); circle.reload(); members.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(false); }
  }

  // A failed background refresh leaves the loaded page (and any open editor or chat) alone.
  if (circle.error && !loaded) return <Page title={t('cp.title')}><ErrorState message={circle.error} onRetry={circle.reload} /></Page>;
  if (!loaded) return <Page title={t('cp.title')}><Skeleton className="h-40 w-full" /></Page>;
  if (!c) {
    return (
      <Page title={t('cp.title')}>
        <EmptyState title={t('cp.gone')} action={<Button size="sm" onClick={() => nav('/circles')}>{t('cp.back')}</Button>}>
          {t('cp.goneH')}
        </EmptyState>
      </Page>
    );
  }

  const manage = canManage(c.my_role);
  const meet = formatMeet(c.meet_at, dateLocale(lang)[0] ?? 'en-IN');
  const past = meetIsPast(c.meet_at);

  return (
    <Page title={c.name} subtitle={`${t(`cd.topic.${c.topic}`)} · ${t(c.member_count === 1 ? 'cd.member1' : 'cd.memberN').replace('{n}', String(c.member_count))}${c.owner_name ? ` · ${t('cp.byOwner').replace('{name}', c.owner_name)}` : ''}`}
      action={
        <MoreMenu label={t('safe.more').replace('{name}', c.name)}>
          <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => setDialog('report')}>{t('cp.report')}</MenuItem>
          {admin.data && officialQ.data && (
            <MenuItem icon={<BadgeCheck className="h-[18px] w-[18px]" aria-hidden />}
              onSelect={() => { void api.clubs.setOfficial(c.id, !isOfficial).then(() => { officialQ.reload(); toast({ title: t(isOfficial ? 'cp.unofficialT' : 'cp.officialT'), tone: 'success' }); }).catch((e) => toast({ title: friendlyMessage(e), tone: 'error' })); }}>
              {t(isOfficial ? 'cp.rmOfficial' : 'cp.mkOfficial')}
            </MenuItem>
          )}
        </MoreMenu>
      }>
      <Link to="/circles" className="hit44 mb-3 inline-flex items-center gap-1 text-[0.9375rem] font-medium text-accent"><ArrowLeft className="h-4 w-4" aria-hidden /> {t('cp.all')}</Link>
      <div className="float-right"><ShareLink title={c.name} qr /></div>

      <section className="card space-y-4 p-4" aria-label={t('cp.about')}>
        {isOfficial && <p className="inline-flex items-center gap-1.5 text-[0.9375rem] font-bold text-accent" data-testid="official-badge"><BadgeCheck className="h-5 w-5" aria-hidden /> {t('cd.official')}</p>}
        {c.description ? <p className="whitespace-pre-line text-[1rem] leading-relaxed">{c.description}</p> : <p className="text-muted">{t('cp.noDesc')}</p>}
        {(meet || manage) && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[rgb(var(--fill)/0.08)] p-3" data-testid="circle-meet">
            <CalendarDays className="h-5 w-5 text-accent" aria-hidden />
            <div className="min-w-0 flex-1">
              {meet ? (<><p className="font-semibold">{t(past ? 'cp.lastMeet' : 'cp.nextMeet')}{meet}</p>{!past && c.meet_at && <CountdownChip at={c.meet_at} />}{c.meet_note && <p className="text-[0.9375rem] text-muted">{c.meet_note}</p>}
                {!past && c.meet_at && <Button size="sm" variant="ghost" className="!min-h-11 !px-0" icon={<CalendarPlus className="h-4 w-4" aria-hidden />}
                  onClick={() => void download(icsName(c.name), icsFile(eventsToIcs([{ id: c.id, title: c.name, description: c.meet_note ?? '', venue: '', starts_at: c.meet_at!, ends_at: null }], new Date(), t('ics.alarm'))))}>{t('cm.add')}</Button>}</>)
                : <p className="text-muted">{t('cp.noMeet')}</p>}
            </div>
            {manage && <Button size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => setDialog('edit')}>{t('tp.edit')}</Button>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {isMember ? (
            <Button variant="danger" icon={<LogOut className="h-4 w-4" aria-hidden />} loading={busy} onClick={() => (c.my_role === 'owner' && c.member_count > 1 ? setDialog('leave') : run(async () => { await api.circles.leave(c.id); nav('/circles'); }, t('cp.leftT')))}>{t('cp.leave')}</Button>
          ) : (
            <Button variant="primary" loading={busy} disabled={c.is_full} onClick={() => run(() => api.circles.join(c.id), t('cp.welcome').replace('{name}', c.name))}>{c.is_full ? t('cp.full') : t('circles.join')}</Button>
          )}
        </div>
      </section>

      {/* Without the club list, members would silently lose the badge and the announcements. */}
      {isMember && officialQ.error && !officialQ.data && <div className="mt-5"><ErrorState message={officialQ.error} onRetry={officialQ.reload} /></div>}

      {isMember && isOfficial && <ClubAnnouncements circleId={c.id} canPost={manage} />}

      {eventsError && (
        <section className="mt-5" aria-label={t('cp.clubEvents')}>
          <h2 className="mb-2 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><CalendarDays className="h-4 w-4" aria-hidden /> {t('circle.events')}</h2>
          <ErrorState message={eventsError} onRetry={clubEvents.reload} />
        </section>
      )}
      {eventRows.length > 0 && (
        <section className="mt-5" aria-label={t('cp.clubEvents')}>
          <h2 className="mb-2 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><CalendarDays className="h-4 w-4" aria-hidden /> {t('circle.events')}</h2>
          <ul className="card divide-y-[0.5px] divide-line" data-testid="club-events">
            {eventRows.map((ev) => (
              <li key={ev.id}>
                <Link to={`/events/${ev.id}`} className="block p-3">
                  <span className="block font-semibold">{ev.title}</span>
                  <span className="block text-[0.875rem] text-muted">{t(`cd.cat.${ev.category}`)} · {whenText({ starts_at: ev.starts_at, ends_at: null }, ...dateLocale(lang))}{ev.venue ? ` · ${ev.venue}` : ''} · {t('cd.going').replace('{n}', `${ev.going_count}${ev.capacity ? `/${ev.capacity}` : ''}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5" aria-label={t('cp.members')}>
        <h2 className="mb-2 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><Users className="h-4 w-4" aria-hidden /> {t('circle.members')}</h2>
        {!isMember ? (
          <p className="card p-4 text-[0.9375rem] text-muted">{t('cp.joinToSee')}</p>
        ) : members.error && !membersLoaded ? <ErrorState message={members.error} onRetry={members.reload} />
          : (
            <>
            {memberRows.length >= MEMBER_SEARCH_FROM && (
              <div className="mb-2">
                <label className="sr-only" htmlFor="member-search">{t('circle.findMember')}</label>
                <input id="member-search" type="search" maxLength={80} className="input min-h-11 w-full" placeholder={t('circle.findMember')} value={who} onChange={(e) => setWho(e.target.value)} />
                {filterMembers(memberRows, who).length === 0 && <p role="status" className="px-1 pt-1 text-sm text-muted">{t('circle.noMember')}</p>}
              </div>
            )}
            <ul className="card divide-y-[0.5px] divide-line" data-testid="circle-members">
              {filterMembers(memberRows, who).map((m) => (
                <li key={m.user_id} className="flex items-center gap-3 p-3">
                  <Avatar name={m.full_name} id={m.user_id} url={m.avatar_url} size="md" />
                  <div className="min-w-0 flex-1">
                    <span className="flex items-center gap-1"><Link to={`/u/${m.user_id}`} className="-my-2.5 block min-w-11 truncate py-2.5 font-semibold">{m.full_name}</Link><VerifyMark id={m.user_id} /></span>
                    <p className="truncate text-[0.875rem] text-muted">{m.branch} · {t('find.s.year').replace('{n}', String(m.year))}</p>
                  </div>
                  {m.role !== 'member' && <Chip tone={m.role === 'owner' ? 'accent' : 'vibe'}>{m.role === 'owner' ? <Crown className="mr-1 inline h-3.5 w-3.5" aria-hidden /> : <Shield className="mr-1 inline h-3.5 w-3.5" aria-hidden />}{t(m.role === 'owner' ? 'cp.owner' : 'cp.mod')}</Chip>}
                  {manage && m.role !== 'owner' && m.user_id !== undefined && (c.my_role === 'owner' || m.role === 'member') && (
                    <MoreMenu label={t('cp.manage').replace('{name}', m.full_name)}>
                      {c.my_role === 'owner' && (
                        <MenuItem icon={<Shield className="h-[18px] w-[18px]" aria-hidden />}
                          onSelect={() => run(() => api.circles.setRole(c.id, m.user_id, m.role === 'mod' ? 'member' : 'mod'), m.role === 'mod' ? t('cp.modRemoved') : t('cp.nowMod').replace('{name}', m.full_name))}>
                          {t(m.role === 'mod' ? 'cp.unmod' : 'cp.makeMod')}
                        </MenuItem>
                      )}
                      <MenuItem danger icon={<LogOut className="h-[18px] w-[18px]" aria-hidden />}
                        onSelect={() => run(() => api.circles.removeMember(c.id, m.user_id, true), t('tp.removed').replace('{name}', m.full_name))}>{t('cp.removeBlock')}</MenuItem>
                    </MoreMenu>
                  )}
                </li>
              ))}
            </ul>
            </>
          )}
      </section>

      {isMember && <GroupChat scope="circle" id={c.id} title={t('cp.chat')} />}

      {dialog === 'edit' && (
        <CircleEditor open circle={c} onClose={() => setDialog(null)} onSave={async (p) => { await api.circles.update(c.id, p); toast({ title: t('cp.updated'), tone: 'success' }); circle.reload(); }} />
      )}
      <Modal open={dialog === 'leave'} onClose={() => setDialog(null)} title={t('cp.leaveQ')}>
        <p className="text-sm text-muted">{t('cp.leaveH')}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>{t('cp.stay')}</Button>
          <Button variant="danger" loading={busy} onClick={() => run(async () => { await api.circles.leave(c.id); setDialog(null); nav('/circles'); }, t('cp.leftT'))}>{t('circles.leave')}</Button>
        </div>
      </Modal>
      <Modal open={dialog === 'report'} onClose={() => setDialog(null)} title={t('cp.report')}>
        <TextAreaField label={t('bd.repQ')} rows={3} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} hint={t('cp.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>{t('bd.cancel')}</Button>
          <Button loading={busy} disabled={reason.trim().length < 3} onClick={() => run(async () => { await api.circles.report(c.id, reason); setDialog(null); setReason(''); }, t('bd.sent'))}>{t('bd.send')}</Button>
        </div>
      </Modal>
    </Page>
  );
}
