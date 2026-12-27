import { ArrowLeft, CalendarClock, Check, Flag, Pencil, Users, X } from 'lucide-react';
import { VerifyMark } from '../components/VerifyMark';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { MenuItem, MoreMenu } from '../components/SafetyActions';
import { TeamupEditor } from '../components/TeamupEditor';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { TextAreaField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useT } from '../hooks/useT';
import { endsText } from '../lib/badgeText';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { ShareLink } from '../components/ShareLink';
import { GroupChat } from '../components/GroupChat';
import { friendlyMessage } from '../lib/errors';
import { applyState, placesLeft } from '../lib/teamups';
import { TEAMUP_LIMITS, type TeamupMember, type TeamupResponse } from '../lib/types';

const POLL = { activeMs: 45_000, idleMs: 180_000, idleAfterMs: 120_000 } as const;

export default function TeamupPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { toast } = useToast();
  const { t: tr } = useT();
  const post = useLiveQuery(async () => ({ id, post: await api.teamups.get(id) }), [id], { poll: POLL });
  const loaded = post.data?.id === id;   // false while the data on hand still belongs to another post
  const t = loaded ? post.data!.post : null;
  const state = t ? applyState(t) : null;
  const showTeam = !!t && (t.is_mine || t.my_response === 'accepted');
  const responsesKey = `${id}:${!!t?.is_mine}`;
  const responses = useLiveQuery(async () => ({ key: responsesKey, rows: t?.is_mine ? await api.teamups.responses(id) : ([] as TeamupResponse[]) }), [id, !!t?.is_mine], { poll: POLL });
  const responsesLoaded = responses.data?.key === responsesKey;
  const responseRows = responsesLoaded ? responses.data!.rows : [];
  const team = useLiveQuery(() => (showTeam ? api.teamups.team(id) : Promise.resolve([] as TeamupMember[])), [id, showTeam, t?.accepted_count], { poll: POLL });
  const [busy, setBusy] = useState<string | null>(null);
  const [again, setAgain] = useState(false);
  const [dialog, setDialog] = useState<'edit' | 'apply' | 'report' | 'close' | null>(null);
  const [text, setText] = useState('');
  const openDialog = (d: 'edit' | 'apply' | 'report' | 'close') => { setText(''); setDialog(d); };

  async function run(key: string, fn: () => Promise<void>, ok?: string) {
    setBusy(key);
    try { await fn(); if (ok) toast({ title: ok, tone: 'success' }); post.reload(); responses.reload(); team.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  // A failed background refresh leaves the loaded page (and any open editor or chat) alone.
  if (post.error && !loaded) return <Page title={tr('tp.title')}><ErrorState message={post.error} onRetry={post.reload} /></Page>;
  if (!loaded) return <Page title={tr('tp.title')}><Skeleton className="h-40 w-full" /></Page>;
  if (!t || !state) {
    return (
      <Page title={tr('tp.title')}>
        <EmptyState title={tr('tp.gone')} action={<Button size="sm" onClick={() => nav('/teamups')}>{tr('tp.back')}</Button>}>
          {tr('tp.goneH')}
        </EmptyState>
      </Page>
    );
  }
  const live = t.status === 'open' || t.status === 'filled';
  const ends = endsText(t.expires_at, tr);
  const yearText = (n: number) => tr('find.s.year').replace('{n}', String(n));

  return (
    <Page title={t.title} subtitle={`${tr(`cd.kind.${t.kind}`)}${t.subject ? ` · ${t.subject}` : ''}`}
      action={!t.is_mine ? (
        <MoreMenu label={tr('safe.more').replace('{name}', t.title)}>
          <MenuItem icon={<Flag className="h-[18px] w-[18px]" aria-hidden />} onSelect={() => openDialog('report')}>{tr('bd.repT')}</MenuItem>
        </MoreMenu>
      ) : undefined}>
      <Link to="/teamups" className="hit44 mb-3 inline-flex items-center gap-1 text-[0.9375rem] font-medium text-accent"><ArrowLeft className="h-4 w-4" aria-hidden /> {tr('tp.all')}</Link>
      <div className="float-right"><ShareLink title={t.title} qr /></div>

      <section className="card space-y-4 p-4" aria-label={tr('tp.about')}>
        {t.details ? <p className="whitespace-pre-line text-[1rem] leading-relaxed">{t.details}</p> : <p className="text-muted">{tr('tp.noDetails')}</p>}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem] text-muted">
          <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden /> <span data-testid="places">{tr(t.slots === 1 ? 'cd.place1' : 'cd.placeN').replace('{a}', String(t.accepted_count)).replace('{s}', String(t.slots))}</span></span>
          <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" aria-hidden /> {t.status === 'closed' ? tr('bg.closed') : ends}</span>
        </p>
        {!t.is_mine && (
          <Link to={`/u/${t.author_id}`} className="flex items-center gap-3 rounded-xl bg-[rgb(var(--fill)/0.08)] p-3">
            <Avatar name={t.author_name} id={t.author_id} url={t.author_avatar} size="md" />
            <span className="min-w-0"><span className="-my-2.5 block truncate py-2.5 font-semibold">{t.author_name}</span><span className="block truncate text-[0.875rem] text-muted">{t.author_branch} · {yearText(t.author_year)}</span></span>
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2" data-testid="teamup-actions">
          {state === 'can_apply' && <Button variant="primary" onClick={() => openDialog('apply')}>{tr('tp.imIn')}</Button>}
          {state === 'pending' && (<><Chip tone="accent">{tr('tp.waitReply')}</Chip><Button variant="ghost" loading={busy === 'w'} onClick={() => run('w', () => api.teamups.withdraw(t.id), tr('tp.withdrawn'))}>{tr('tp.withdraw')}</Button></>)}
          {state === 'accepted' && (<><Chip tone="accent">{tr('bg.in')}</Chip><Button variant="ghost" loading={busy === 'w'} onClick={() => run('w', () => api.teamups.withdraw(t.id), tr('tp.leftTeam'))}>{tr('tp.leave')}</Button></>)}
          {state === 'declined' && <p className="text-[0.9375rem] text-muted">{tr('tp.declinedS')}</p>}
          {state === 'full' && <p className="text-[0.9375rem] text-muted">{tr('tp.fullS')}</p>}
          {state === 'ended' && <p className="text-[0.9375rem] text-muted">{tr('tp.endedS')}</p>}
          {state === 'mine' && (
            <>
              {live && <Button variant="secondary" icon={<Pencil className="h-4 w-4" aria-hidden />} onClick={() => openDialog('edit')}>{tr('tp.edit')}</Button>}
              {live && <Button variant="danger" loading={busy === 'c'} onClick={() => openDialog('close')}>{tr('bd.close')}</Button>}
              {t.status === 'closed' && <Button loading={busy === 'c'} onClick={() => run('c', () => api.teamups.close(t.id, false), tr('bd.reopened'))}>{tr('bd.reopen')}</Button>}
              {t.status === 'expired' && <p className="text-[0.9375rem] text-muted">{tr('tp.expiredS')}</p>}
              {(t.status === 'closed' || t.status === 'expired') && <Button variant="secondary" onClick={() => setAgain(true)}>{tr('again.btn')}</Button>}
            </>
          )}
        </div>
      </section>

      {t.is_mine && (
        <section className="mt-5" aria-label={tr('tp.answers')}>
          <h2 className="mb-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{tr('tp.answers')} {t.pending_count ? `(${tr('bg.waitingN').replace('{n}', String(t.pending_count))})` : ''}</h2>
          {responses.error && !responsesLoaded ? <ErrorState message={responses.error} onRetry={responses.reload} />
            : responseRows.length === 0 ? <p className="card p-4 text-[0.9375rem] text-muted">{tr('tp.noAnswers')}</p>
            : (
              <ul className="card divide-y-[0.5px] divide-line" data-testid="teamup-responses">
                {responseRows.map((r) => (
                  <li key={r.user_id} className="space-y-2 p-3" aria-label={tr('tp.answerFrom').replace('{name}', r.full_name)}>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.full_name} id={r.user_id} url={r.avatar_url} size="md" />
                      <div className="min-w-0 flex-1">
                        <span className="flex items-center gap-1"><Link to={`/u/${r.user_id}`} className="-my-2.5 block min-w-0 truncate py-2.5 font-semibold">{r.full_name}</Link><VerifyMark id={r.user_id} /></span>
                        <p className="truncate text-[0.875rem] text-muted">{r.branch} · {yearText(r.year)}</p>
                      </div>
                      {r.status !== 'pending' && <Chip tone={r.status === 'accepted' ? 'accent' : 'default'}>{tr(r.status === 'accepted' ? 'tp.accepted' : 'tp.declined')}</Chip>}
                    </div>
                    {r.note && <p className="rounded-xl bg-[rgb(var(--fill)/0.1)] p-3 text-[0.9375rem]">{r.note}</p>}
                    <div className="flex flex-wrap gap-2">
                      {r.status === 'pending' && (
                        <>
                          <Button size="sm" icon={<Check className="h-4 w-4" aria-hidden />} aria-label={tr('tp.acceptName').replace('{name}', r.full_name)} disabled={placesLeft(t) === 0 || !live}
                            loading={busy === `a${r.user_id}`} onClick={() => run(`a${r.user_id}`, () => api.teamups.decide(t.id, r.user_id, true), tr('tp.isIn').replace('{name}', r.full_name))}>{tr('inbox.accept')}</Button>
                          <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" aria-hidden />} aria-label={tr('tp.declineName').replace('{name}', r.full_name)}
                            loading={busy === `d${r.user_id}`} onClick={() => run(`d${r.user_id}`, () => api.teamups.decide(t.id, r.user_id, false), tr('tp.declined'))}>{tr('inbox.decline')}</Button>
                        </>
                      )}
                      {r.status === 'accepted' && (
                        <Button size="sm" variant="ghost" aria-label={tr('tp.removeName').replace('{name}', r.full_name)} loading={busy === `d${r.user_id}`}
                          onClick={() => run(`d${r.user_id}`, () => api.teamups.decide(t.id, r.user_id, false), tr('tp.removed').replace('{name}', r.full_name))}>{tr('tp.remove')}</Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {showTeam && (
        <section className="mt-5" aria-label={tr('tp.team')}>
          <h2 className="mb-2 flex items-center gap-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><Users className="h-4 w-4" aria-hidden /> {tr('tp.team')}</h2>
          <ul className="card divide-y-[0.5px] divide-line" data-testid="teamup-team">
            {(team.data ?? []).map((m) => (
              <li key={m.user_id} className="flex items-center gap-3 p-3">
                <Avatar name={m.full_name} id={m.user_id} url={m.avatar_url} size="md" />
                <div className="min-w-0 flex-1">
                  <span className="flex items-center gap-1"><Link to={`/u/${m.user_id}`} className="-my-2.5 block min-w-0 truncate py-2.5 font-semibold">{m.full_name}</Link><VerifyMark id={m.user_id} /></span>
                  <p className="truncate text-[0.875rem] text-muted">{m.branch} · {yearText(m.year)}</p>
                </div>
                {m.is_author && <Chip tone="accent">{tr('tp.author')}</Chip>}
              </li>
            ))}
          </ul>
          <p className="mt-2 px-1 text-[0.8125rem] text-muted">{tr('tp.teamH')}</p>
        </section>
      )}
      {showTeam && <GroupChat scope="teamup" id={t.id} title={tr('tp.chat')} />}

      {dialog === 'edit' && (
        <TeamupEditor open post={t} onClose={() => setDialog(null)} onSave={async (p) => { await api.teamups.update(t.id, p); toast({ title: tr('tp.updated'), tone: 'success' }); post.reload(); }} />
      )}
      {again && (
        <TeamupEditor open copy={t} onClose={() => setAgain(false)} onCreate={async (d) => { const next = await api.teamups.create(d); toast({ title: tr('ts.tm'), body: tr('ts.tmB'), tone: 'success' }); nav(`/teamups/${next}`); }} />
      )}
      <Modal open={dialog === 'apply'} onClose={() => { if (!busy) setDialog(null); }} title={tr('tp.joinT')}>
        <TextAreaField label={tr('tp.note')} rows={3} value={text} maxLength={TEAMUP_LIMITS.note} onChange={(e) => setText(e.target.value)}
          hint={tr('tp.noteH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={!!busy} onClick={() => setDialog(null)}>{tr('bd.cancel')}</Button>
          <Button loading={busy === 'r'} onClick={() => run('r', async () => { await api.teamups.respond(t.id, text); setDialog(null); setText(''); }, tr('tp.sent'))}>{tr('tp.send')}</Button>
        </div>
      </Modal>
      <Modal open={dialog === 'close'} onClose={() => setDialog(null)} title={tr('tp.closeQ')}>
        <p className="text-sm text-muted">{tr('tp.closeH')}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setDialog(null)}>{tr('tp.keep')}</Button>
          <Button variant="danger" loading={busy === 'c'} onClick={() => run('c', async () => { await api.teamups.close(t.id, true); setDialog(null); }, tr('bd.closed'))}>{tr('bd.close')}</Button>
        </div>
      </Modal>
      <Modal open={dialog === 'report'} onClose={() => { if (!busy) setDialog(null); }} title={tr('bd.repT')}>
        <TextAreaField label={tr('bd.repQ')} rows={3} value={text} maxLength={500} onChange={(e) => setText(e.target.value)} hint={tr('bd.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={!!busy} onClick={() => setDialog(null)}>{tr('bd.cancel')}</Button>
          <Button loading={busy === 'p'} disabled={text.trim().length < 3} onClick={() => run('p', async () => { await api.teamups.report(t.id, text); setDialog(null); setText(''); }, tr('bd.sent'))}>{tr('bd.send')}</Button>
        </div>
      </Modal>
    </Page>
  );
}
