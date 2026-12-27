import { venueMapUrl } from '../lib/venueUrl';
import { VerifyMark } from '../components/VerifyMark';
import { Linkify } from '../lib/linkify';
import { CountdownChip } from '../components/CountdownChip';
import { ArrowLeft, CalendarClock, Flag, MapPin, Pencil, Users } from 'lucide-react';
import { icsFile, icsName, eventsToIcs } from '../lib/ics';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventEditor } from '../components/EventEditor';
import { Page } from '../components/layout/Page';
import { MenuItem, MoreMenu } from '../components/SafetyActions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { SelectField, TextAreaField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useT } from '../hooks/useT';
import { dateLocale, friendsLine } from '../lib/badgeText';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { ShareLink } from '../components/ShareLink';
import { ClashNote } from '../components/ClashNote';
import { EventPoster } from '../components/EventPoster';
import { GroupChat } from '../components/GroupChat';
import { checkinOpen, GuestCheckIn, HostCheckIn } from '../components/EventCheckIn';
import { useAsync } from '../hooks/useAsync';
import { friendlyMessage } from '../lib/errors';
import { isFull, rsvpState, whenText } from '../lib/events';
import type { RsvpStatus } from '../lib/types';
import { useDownload } from '../hooks/useDownload';

const POLL = { activeMs: 45_000, idleMs: 180_000, idleAfterMs: 120_000 } as const;

export default function EventPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { t, lang } = useT();
  const download = useDownload();
  const ev = useLiveQuery(async () => ({ id, event: await api.events.get(id) }), [id], { poll: POLL });
  const loaded = ev.data?.id === id;   // false while the data on hand still belongs to another event
  const e = loaded ? ev.data!.event : null;
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'edit' | 'cancel' | 'report' | 'again' | null>(null);
  const [text, setText] = useState('');
  const waitPos = useAsync(() => (e?.my_rsvp === 'waitlist' ? api.events.waitlistPosition(id) : Promise.resolve(null)), [id, e?.my_rsvp, e?.going_count]);
  const myClubs = useAsync(async () => {
    if (!e?.is_mine) return [];
    const [official, mine] = await Promise.all([api.clubs.official(), api.circles.list({ mine: true }, { limit: 50, offset: 0 })]);
    const ids = new Set(mine.filter((c) => c.my_role === 'owner' || c.my_role === 'mod').map((c) => c.id));
    return official.filter((o) => ids.has(o.id));
  }, [e?.id, e?.is_mine]);
  const club = useAsync(() => (e ? api.events.clubsOf([e.id]).then((m) => m[e.id] ?? null) : Promise.resolve(null)), [e?.id]);
  const openDialog = (d: 'edit' | 'cancel' | 'report' | 'again') => { setText(''); setDialog(d); };

  async function run(key: string, fn: () => Promise<void>, ok?: string) {
    setBusy(key);
    try { await fn(); if (ok) toast({ title: ok, tone: 'success' }); ev.reload(); }
    catch (err) { toast({ title: friendlyMessage(err), tone: 'error' }); ev.reload(); }
    finally { setBusy(null); }
  }

  // A failed background refresh leaves the loaded page (and any open editor or chat) alone.
  if (ev.error && !loaded) return <Page title={t('ep.title')}><ErrorState message={ev.error} onRetry={ev.reload} /></Page>;
  if (!loaded) return <Page title={t('ep.title')}><Skeleton className="h-40 w-full" /></Page>;
  if (!e) {
    return (
      <Page title={t('ep.title')}>
        <EmptyState title={t('ep.gone')} action={<Button size="sm" onClick={() => nav('/events')}>{t('ep.back')}</Button>}>
          {t('tp.goneH')}
        </EmptyState>
      </Page>
    );
  }
  const state = rsvpState(e);
  const full = isFull(e);
  const friends = friendsLine(e.friends_going, e.friend_names, t);
  const category = t(`cd.cat.${e.category}`);
  const rsvp = (s: RsvpStatus | null, ok: string) => run('r', () => api.events.rsvp(e.id, s), ok);

  return (
    <Page title={e.title} subtitle={club.data ? `${category} · ${club.data.name}` : category}
      action={!e.is_mine ? (
        <MoreMenu label={t('safe.more').replace('{name}', e.title)}>
          <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => openDialog('report')}>{t('ep.report')}</MenuItem>
        </MoreMenu>
      ) : undefined}>
      <Link to="/events" className="hit44 mb-3 inline-flex items-center gap-1 text-[0.9375rem] font-medium text-accent"><ArrowLeft className="h-4 w-4" aria-hidden /> {t('ep.all')}</Link>

      <section className="card space-y-4 p-4" aria-label={t('ep.about')}>
        {e.phase === 'cancelled' && <p role="status" className="rounded-xl bg-danger/[0.08] p-3 text-[0.9375rem] font-semibold text-danger">{t('ep.cancelledS')}</p>}
        {club.data && <Link to={`/circles/${club.data.id}`} data-testid="event-club"><Chip tone="accent">{t('cd.official')} · {club.data.name}</Chip></Link>}
        {(e.phase === 'upcoming' || e.phase === 'live') && <ClashNote event={e} />}
        {e.description ? <p className="whitespace-pre-line text-[1rem] leading-relaxed"><Linkify text={e.description} /></p> : <p className="text-muted">{t('tp.noDetails')}</p>}
        <ul className="space-y-1.5 text-[0.9375rem] text-muted">
          <li className="inline-flex items-center gap-2"><CalendarClock className="h-4 w-4" aria-hidden /> <span data-testid="when">{whenText(e, ...dateLocale(lang))}</span>{e.phase === 'upcoming' && <CountdownChip at={e.starts_at} />}{e.phase === 'live' && <Chip tone="accent">{t('bg.live')}</Chip>}</li>
          {e.venue && <li className="flex items-center gap-2"><MapPin className="h-4 w-4" aria-hidden /> {e.venue}{venueMapUrl(e.venue) && <a href={venueMapUrl(e.venue)!} target="_blank" rel="noopener noreferrer" className="hit44 inline-flex items-center font-bold text-accent hover:underline">{t('ev.map')}</a>}</li>}
          <li className="flex items-center gap-2"><Users className="h-4 w-4" aria-hidden /> <span data-testid="going">{t(e.capacity ? 'cd.goingOf' : 'cd.going').replace('{n}', String(e.going_count)).replace('{c}', String(e.capacity))}</span>{e.interested_count > 0 && <span>· {t('ep.interestedN').replace('{n}', String(e.interested_count))}</span>}</li>
        </ul>
        {friends && <p className="text-[0.9375rem] font-medium" data-testid="friends-going">{friends}</p>}
        {!e.is_mine && (
          <Link to={`/u/${e.host_id}`} className="flex items-center gap-3 rounded-xl bg-[rgb(var(--fill)/0.08)] p-3">
            <Avatar name={e.host_name} id={e.host_id} url={e.host_avatar} size="md" />
            <span className="min-w-0"><span className="flex items-center gap-1"><span className="truncate font-semibold">{e.host_name}</span><VerifyMark id={e.host_id} /></span><span className="block text-[0.875rem] text-muted">{t('st.host')}</span></span>
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2" data-testid="event-actions">
          <ShareLink title={e.title} qr />
          {e.is_mine && e.phase !== 'cancelled' && <EventPoster id={e.id} title={e.title} venue={e.venue} when={whenText(e, ...dateLocale(lang))} />}
          {state === 'open' && (
            <>
              {e.my_rsvp === 'going'
                ? <Chip tone="accent">{t('bg.going')}</Chip>
                : e.my_rsvp === 'waitlist'
                  ? <Chip tone="accent">{t('ep.waitlist')}{waitPos.data ? ` (#${waitPos.data})` : ''}</Chip>
                  : <Button variant="primary" loading={busy === 'r'} onClick={() => rsvp('going', t(full ? 'ep.onWait' : 'bg.going'))}>{t(full ? 'ep.joinWait' : 'ep.going')}</Button>}
              {e.my_rsvp === 'interested'
                ? <Chip tone="accent">{t('bg.interested')}</Chip>
                : e.my_rsvp !== 'going' && <Button variant="secondary" loading={busy === 'r'} onClick={() => rsvp('interested', t('ep.marked'))}>{t('bg.interested')}</Button>}
              {e.my_rsvp && <Button variant="ghost" loading={busy === 'r'} onClick={() => rsvp(null, t('ep.rsvpGone'))}>{t('ep.rsvpRm')}</Button>}
              <Button variant="ghost" onClick={() => void download(icsName(e.title), icsFile(eventsToIcs([e], new Date(), t('ics.alarm'))))}>{t('ep.addCal')}</Button>
            </>
          )}
          {state === 'ended' && <p className="text-[0.9375rem] text-muted">{t('ep.endedS')}</p>}
          {state === 'cancelled' && e.my_rsvp && <Button variant="ghost" loading={busy === 'r'} onClick={() => rsvp(null, t('ep.rsvpGone'))}>{t('ep.rsvpRm')}</Button>}
          {state === 'mine' && (
            <>
              {e.phase !== 'ended' && e.phase !== 'cancelled' && <Button variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => openDialog('edit')}>{t('tp.edit')}</Button>}
              {e.phase !== 'ended' && e.phase !== 'cancelled' && <Button variant="danger" onClick={() => openDialog('cancel')}>{t('ep.cancelBtn')}</Button>}
              {e.phase === 'cancelled' && <Button loading={busy === 'c'} onClick={() => run('c', () => api.events.cancel(e.id, false), t('ep.backOn'))}>{t('ep.bring')}</Button>}
              {e.phase === 'ended' && <p className="text-[0.9375rem] text-muted">{t('ep.expiredS')}</p>}
              {(e.phase === 'ended' || e.phase === 'cancelled') && <Button variant="secondary" onClick={() => openDialog('again')}>{t('again.btn')}</Button>}
            </>
          )}
        </div>
        {full && state === 'open' && <p className="text-[0.8125rem] text-muted">{t('ep.fullS')}</p>}
        {e.my_rsvp === 'waitlist' && state === 'open' && <p className="text-[0.8125rem] text-muted">{t('ep.autoS')}</p>}
        {e.my_rsvp === 'going' && state === 'open' && checkinOpen(e) && <GuestCheckIn event={e} />}
        {!e.is_mine && state === 'open' && <p className="text-[0.8125rem] text-muted">{t('ep.seeS')}</p>}
      </section>

      {e.is_mine && (myClubs.data ?? []).length > 0 && e.phase !== 'ended' && (
        <section className="card mt-4 p-4" aria-label={t('ep.clubPage')}>
          <SelectField label={t('ep.showOn')} value={club.data?.id ?? ''} hint={t('ep.clubHint')}
            onChange={(x) => void run('club', () => api.events.setClub(e.id, x.target.value || null).then(club.reload), t(x.target.value ? 'ep.added' : 'ep.unadded'))}>
            <option value="">{t('ep.none')}</option>
            {(myClubs.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
        </section>
      )}

      {e.is_mine && e.phase !== 'cancelled' && e.phase !== 'ended' && <div className="mt-4"><HostCheckIn event={e} /></div>}

      {(e.is_mine || e.my_rsvp === 'going') && e.phase !== 'cancelled' && <GroupChat scope="event" id={e.id} title={t('ep.chat')} />}

      {dialog === 'edit' && (
        <EventEditor open event={e} onClose={() => setDialog(null)} onSave={async (p) => { await api.events.update(e.id, p); toast({ title: t('ep.updated'), tone: 'success' }); ev.reload(); }} />
      )}
      {dialog === 'again' && (
        <EventEditor open copy={e} onClose={() => setDialog(null)} onCreate={async (d) => { const next = await api.events.create(d); toast({ title: t('ts.ev'), body: t('ts.evB'), tone: 'success' }); nav(`/events/${next}`); }} />
      )}
      <Modal open={dialog === 'cancel'} onClose={() => setDialog(null)} title={t('ep.cancelQ')}>
        <p className="text-sm text-muted">{t('ep.cancelH')}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>{t('ep.keep')}</Button>
          <Button variant="danger" loading={busy === 'c'} onClick={() => run('c', async () => { await api.events.cancel(e.id, true); setDialog(null); }, t('ep.cancelledT'))}>{t('ep.cancelBtn')}</Button>
        </div>
      </Modal>
      <Modal open={dialog === 'report'} onClose={() => { if (!busy) setDialog(null); }} title={t('ep.report')}>
        <TextAreaField label={t('bd.repQ')} rows={3} value={text} maxLength={500} onChange={(x) => setText(x.target.value)} hint={t('ep.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={!!busy} onClick={() => setDialog(null)}>{t('bd.cancel')}</Button>
          <Button loading={busy === 'p'} disabled={text.trim().length < 3} onClick={() => run('p', async () => { await api.events.report(e.id, text); setDialog(null); setText(''); }, t('bd.sent'))}>{t('bd.send')}</Button>
        </div>
      </Modal>
    </Page>
  );
}
