import { clearSent, readSession, writeSession } from '../lib/sessionState';
import { deviceLocale } from '../lib/badgeText';
import { isString, useSessionState } from '../hooks/useSessionState';
import { useOnline } from '../hooks/useOnline';
import { useT } from '../hooks/useT';
import { ChatPhoto, PHOTO_PLACEHOLDER, PhotoSender } from '../components/ChatPhoto';
import { focusBubble, MessageBubble } from '../components/MessageBubble';
import { ArrowLeft, ArrowUp, Copy, Flag, Search, ShieldCheck, X } from 'lucide-react';
import { REPORT_REASONS } from '../config/options';
import { Modal } from '../components/ui/Modal';
import { SelectField } from '../components/ui/Field';
import { MeetupShare } from '../components/MeetupShare';
import { VerifyMark } from '../components/VerifyMark';
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { useEarlier } from '../hooks/useEarlier';
import { EarlierButton } from '../components/EarlierButton';
import { CharsLeft } from '../components/CharsLeft';
import { DayMark } from '../components/DayMark';
import { JumpButton } from '../components/JumpButton';
import { hasLink, Linkify } from '../lib/linkify';
import { searchMessages } from '../lib/chatSearch';
import { firstUnreadId } from '../lib/chatUnread';
import { icebreakers } from '../lib/trust';
import { myReaction, reactionCounts, withMyReaction } from '../lib/reactions';
import { MESSAGE_REACTIONS, type ChatMessage, type ChatReaction, type MessageReaction } from '../lib/types';
import { useLiveTick } from '../hooks/useLiveQuery';
import { keepKeyboard } from '../lib/keepKeyboard';

const MAX_LEN = 1000;
const CHAT_POLL = { activeMs: 5000, idleMs: 30_000, idleAfterMs: 120_000 } as const;
const fmt = (iso: string) => new Date(iso).toLocaleTimeString(deviceLocale(), { hour: 'numeric', minute: '2-digit' });

export default function ChatPage() {
  const { t } = useT();
  const online = useOnline();
  const { id = '' } = useParams();
  const { userId, profile: myProfile } = useAuth();
  const social = useSocial();
  const { toast } = useToast();
  const rel = social.relation(id);
  const connected = rel.kind === 'connected';
  const other = social.people[id];

  // Messages and errors carry the chat they belong to, so switching chats never shows the previous conversation.
  const [thread, setThread] = useState<{ chat: string; rows: ChatMessage[] } | null>(null);
  const messages = thread?.chat === id ? thread.rows : null;
  const append = (chat: string, row: ChatMessage) => setThread((now) => (now && now.chat !== chat ? now : { chat, rows: [...(now?.rows ?? []), row] }));
  const [reactions, setReactions] = useState<ChatReaction[]>([]);
  const [picker, setPicker] = useState<string | null>(null);
  const [reportMsg, setReportMsg] = useState<ChatMessage | null>(null);
  const [reportWhy, setReportWhy] = useState<string>(REPORT_REASONS[0]!.label);
  const [reportBusy, setReportBusy] = useState(false);
  const [failure, setError] = useState<{ chat: string; message: string } | null>(null);
  const error = failure?.chat === id ? failure.message : null;
  const [text, setText] = useSessionState(`draft:chat:${id}`, '', isString, (v) => v === '');
  const idRef = useRef(id);
  idRef.current = id;
  const [busy, setBusy] = useState(false);
  const [meetup, setMeetup] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fetchBefore = useCallback((before: string) => api.chat.list(id, before), [id]);
  const earlier = useEarlier(messages, fetchBefore, id);
  const shown = earlier.all;
  const [find, setFind] = useState<string | null>(null);   // null = search closed
  useEffect(() => setFind(null), [id]);
  const visible = searchMessages(shown ?? [], find ?? '');
  const stickRef = useRef(true);
  const [away, setAway] = useState(false);
  // The divider is fixed when the chat is opened and stays put although the messages are marked read straight away.
  const [divider, setDivider] = useState<{ chat: string; msg: string | null } | null>(null);
  const openedRef = useRef('');
  const dividerRef = useRef<HTMLLIElement>(null);
  const jumpedRef = useRef('');
  const checkAway = (el: HTMLElement) => {
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    stickRef.current = near;
    setAway(!near);
  };
  const scrollerRef = useRef<HTMLDivElement>(null);
  const toLatest = () => { stickRef.current = true; setAway(false); endRef.current?.scrollIntoView?.({ block: 'end' }); };

  const load = useCallback(async () => {
    try {
      const [rows, rx] = await Promise.all([api.chat.list(id), api.chat.reactions(id).catch(() => [] as ChatReaction[])]);
      if (openedRef.current !== id) {
        openedRef.current = id;
        setDivider({ chat: id, msg: firstUnreadId(rows, id) });
      }
      setThread({ chat: id, rows });
      setReactions(rx);
      setError(null);
      if (rows.some((m) => m.sender_id === id && !m.read_at)) {
        await api.chat.markRead(id);
        void social.reload();
      }
    } catch (e) { setError({ chat: id, message: friendlyMessage(e) }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useLiveTick(load, { enabled: connected, key: id, signals: [api.chat.subscribe], poll: CHAT_POLL });

  useEffect(() => {
    if (dividerRef.current && jumpedRef.current !== divider?.msg) {
      jumpedRef.current = divider?.msg ?? '';
      dividerRef.current.scrollIntoView?.({ block: 'start' });
      if (scrollerRef.current) checkAway(scrollerRef.current);
    } else if (stickRef.current) endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages, divider]);
  // closing search puts the full list back: return to the newest message if that is where the reader was
  const searched = useRef(false);
  useEffect(() => {
    if (find === null && searched.current && stickRef.current) endRef.current?.scrollIntoView?.({ block: 'end' });
    searched.current = find !== null;
  }, [find]);

  if (id === userId) return <Navigate to="/profile" replace />;
  if (!social.loading && !connected) {
    return (
      <div className="mx-auto max-w-md p-6">
        <h1 className="sr-only">{t('dm.only')}</h1>
        <EmptyState title={t('dm.only')}>{t('dm.onlyT')}
          <span className="mt-3 block"><Link to={`/u/${id}`} className="font-bold text-accent hover:underline">{t('dm.viewProfile')}</Link></span>
        </EmptyState>
      </div>
    );
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy || !navigator.onLine) return;
    setBusy(true);
    const sent = text, sentTo = id;
    try {
      const row = await api.chat.send(sentTo, body);
      // the stored draft too: leaving the chat mid-send must not bring a sent message back
      const key = `draft:chat:${sentTo}`;
      writeSession(key, clearSent(readSession(key, '', isString), sent), (v) => v === '');
      if (idRef.current !== sentTo) return;
      toLatest();
      append(sentTo, row);
      setText((now) => clearSent(now, sent));
    } catch (err) {
      toast({ title: friendlyMessage(err), tone: 'error' });
    } finally { setBusy(false); }
  }

  async function react(messageId: string, next: MessageReaction | null) {
    const before = reactions;
    setReactions((r) => withMyReaction(r, messageId, userId ?? '', next));
    setPicker(null);
    try { await api.chat.react(messageId, next); }
    catch (err) { setReactions(before); toast({ title: friendlyMessage(err), tone: 'error' }); }
  }

  async function copy(body: string) {
    try { await navigator.clipboard.writeText(body); toast({ title: t('chat.copied'), tone: 'success' }); }
    catch { toast({ title: friendlyMessage(null), tone: 'error' }); }
  }

  const name = other?.full_name ?? 'Chat';
  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
      <header className="glass z-10 flex items-center gap-2 border-b-[0.5px] border-line px-2 pb-2.5 pt-[max(env(safe-area-inset-top),12px)]">
        <Link to="/dashboard" aria-label={t('dm.back')} className="hit44 grid h-10 w-10 place-items-center rounded-full text-accent transition active:scale-90 hover:bg-accent/10"><ArrowLeft className="h-6 w-6" strokeWidth={2.2} aria-hidden /></Link>
        <Link to={`/u/${id}`} className="flex min-h-11 min-w-0 items-center gap-3">
          <Avatar name={name} id={id} url={other?.avatar_url} size="sm" />
          <h1 className="min-w-0 truncate text-[1.0625rem] font-semibold" data-testid="chat-title">{name}</h1>
          {other && <VerifyMark id={other.id} />}
        </Link>
        <button type="button" onClick={() => setFind((v) => (v === null ? '' : null))} aria-label={t(find === null ? 'cs.open' : 'cs.close')} aria-expanded={find !== null} className="ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent transition active:scale-90 hover:bg-accent/10">
          {find === null ? <Search className="h-5 w-5" aria-hidden /> : <X className="h-5 w-5" aria-hidden />}
        </button>
        <button type="button" onClick={() => setMeetup(true)} aria-label={t('dm.meetup')} title={t('dm.meetup')} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-accent transition active:scale-90 hover:bg-accent/10"><ShieldCheck className="h-6 w-6" strokeWidth={2.2} aria-hidden /></button>
      </header>
      {find !== null && (
        <div className="border-b-[0.5px] border-line px-3 py-2">
          <input type="search" maxLength={80} autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setFind(null); }} aria-label={t('cs.open')} placeholder={t('cs.open')} className="input min-h-11 w-full" />
          {find.trim() && <p role="status" className="mt-1 text-[0.8125rem] text-muted">{t('cs.found').replace('{n}', String(visible.length))}{earlier.hasMore && ` · ${t('cs.loaded')}`}</p>}
        </div>
      )}
      {meetup && <MeetupShare otherName={name} onClose={() => setMeetup(false)} />}

      <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4" onScroll={(e) => checkAway(e.currentTarget)}>
        {error && messages === null ? <ErrorState message={error} onRetry={() => void load()} /> :
          messages === null ? <Spinner label={t('dm.loading')} /> :
          messages.length === 0 ? (
            <EmptyState title={t('dm.hi')}>
              {t('dm.hiT')}
              <span className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label={t('ch.starters')} data-testid="icebreakers">
                {icebreakers(myProfile, other).map((line) => (
                  <button key={line} type="button" onClick={() => { setText(line); document.getElementById('chat-input')?.focus(); }}
                    className="hit44 rounded-full bg-accent/10 px-3.5 py-2 text-left text-[0.9375rem] font-medium text-accent transition active:scale-95">{line}</button>
                ))}
              </span>
            </EmptyState>
          ) : (
            <>
            <EarlierButton show={earlier.hasMore} busy={earlier.busy} load={earlier.load} scroller={scrollerRef} />
            <ul className="space-y-1.5" aria-label={t('ch.msgs')} data-testid="messages">
              {visible.map((m, i) => {
                const mine = m.sender_id === userId;
                const counts = reactionCounts(reactions, m.id, userId ?? '');
                const open = picker === m.id;
                const my = myReaction(reactions, m.id, userId ?? '');
                return (
                  <Fragment key={m.id}>
                  {divider?.chat === id && divider.msg === m.id && (
                    <li ref={dividerRef} data-testid="unread-divider" className="flex items-center gap-2 py-1 text-[0.8125rem] font-semibold text-accent">
                      <span aria-hidden className="h-px flex-1 bg-line" />{t('chat.unread')}<span aria-hidden className="h-px flex-1 bg-line" />
                    </li>
                  )}
                  <li className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <DayMark at={m.created_at} previous={visible[i - 1]?.created_at} />
                    <MessageBubble open={open} onToggle={() => setPicker(open ? null : m.id)}
                      linked={hasLink(m.body)}
                      photo={m.image_path ? <ChatPhoto path={m.image_path} mine={mine} /> : null}
                      className={`max-w-[80%] whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-left text-[1.0625rem] leading-snug ${mine ? 'rounded-br-md bg-grad text-white' : 'rounded-bl-md bg-surface text-ink'}`}>
                      {!(m.image_path && m.body === PHOTO_PLACEHOLDER) && <Linkify text={m.body} query={find} />}
                      <span className={`mt-0.5 block text-right text-[0.6875rem] ${mine ? 'text-white/85' : 'text-muted'}`}>{fmt(m.created_at)}</span>
                      <span className="sr-only">. {t(open ? 'ch.hideR' : 'ch.showR')}</span>
                    </MessageBubble>
                    {counts.length > 0 && (
                      <span className="mt-0.5 flex flex-wrap gap-1" role="group" aria-label={t('ch.reactions')} data-testid="reaction-counts">
                        {counts.map((c) => (
                          <button key={c.reaction} type="button" aria-pressed={c.mine} aria-label={`${t(`rx.${c.reaction}`)}, ${c.count}`} onClick={() => void react(m.id, c.mine ? null : c.reaction)}
                            className={`hit44 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.8125rem] font-semibold ${c.mine ? 'bg-accent/15 text-accent' : 'bg-surface text-ink'}`}>
                            <span aria-hidden>{c.glyph}</span>{c.count}
                          </button>
                        ))}
                      </span>
                    )}
                    {open && (
                      <span className="mt-1 flex max-w-full flex-wrap gap-1 rounded-3xl bg-surface p-1 shadow-sm" role="group" aria-label={t('ch.pick')} data-testid="reaction-bar">
                        {MESSAGE_REACTIONS.map((r) => (
                          <button key={r.id} type="button" aria-pressed={my === r.id} aria-label={t(`rx.${r.id}`)} onClick={() => void react(m.id, my === r.id ? null : r.id)}
                            className={`hit44 grid h-11 w-11 place-items-center rounded-full text-[1.375rem] transition active:scale-90 ${my === r.id ? 'bg-accent/15' : ''}`}>
                            <span aria-hidden>{r.glyph}</span>
                          </button>
                        ))}
                        {!(m.image_path && m.body === PHOTO_PLACEHOLDER) && (
                          <button type="button" aria-label={t('chat.copy')} onClick={() => { void copy(m.body); setPicker(null); }}
                            className="hit44 grid h-11 w-11 place-items-center rounded-full text-muted transition active:scale-90"><Copy className="h-5 w-5" aria-hidden /></button>
                        )}
                        {!mine && (
                          <button type="button" aria-label={t('dm.report')} onClick={(e) => { focusBubble(e.currentTarget); setReportMsg(m); setPicker(null); }}
                            className="hit44 grid h-11 w-11 place-items-center rounded-full text-muted transition active:scale-90"><Flag className="h-5 w-5" aria-hidden /></button>
                        )}
                      </span>
                    )}
                  </li>
                  </Fragment>
                );
              })}
            </ul>
            </>
          )}
        <div ref={endRef} />
      </div>
          <JumpButton away={away} onJump={toLatest} className="bottom-3 right-4" rows={(shown ?? []).map((m) => ({ id: m.id, theirs: m.sender_id === id }))} />
      </div>

      <Modal open={!!reportMsg} onClose={() => setReportMsg(null)} title={t('dm.report')}>
        <SelectField label={t('safe.problem')} value={reportWhy} onChange={(e) => setReportWhy(e.target.value)}>
          {/* the value stays English: it is what moderators read */}
          {REPORT_REASONS.map((r, i) => <option key={r.label} value={r.label}>{t(`rr.${i as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}</option>)}
        </SelectField>
        <p className="mt-2 text-[0.8125rem] text-muted">{t('dm.reportT')}</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setReportMsg(null)}>{t('safe.cancel')}</Button>
          <Button loading={reportBusy} onClick={async () => {
            if (!reportMsg) return;
            setReportBusy(true);
            try { await api.chat.reportMessage(reportMsg.id, reportWhy, REPORT_REASONS.find((r) => r.label === reportWhy)?.category ?? 'other'); setReportMsg(null); toast({ title: t('ch.reported'), body: t('ch.reportedB'), tone: 'success' }); }
            catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
            finally { setReportBusy(false); }
          }}>{t('safe.send')}</Button>
        </div>
      </Modal>

      {!online && <p role="status" data-testid="send-offline" className="px-4 py-1 text-[0.8125rem] font-semibold text-muted">{t('dm.offline')}</p>}
      <CharsLeft length={text.length} max={MAX_LEN} />
      <form onSubmit={send} className="glass flex items-end gap-2 border-t-[0.5px] border-line p-2.5 pb-[max(env(safe-area-inset-bottom),10px)]" aria-label={t('dm.sendForm')}>
        <PhotoSender onSend={async (photo, caption) => { const row = await api.chat.sendImage(id, photo, caption); stickRef.current = true; append(id, row); }} />
        <label className="sr-only" htmlFor="chat-input">{t('dm.msg')}</label>
        <textarea id="chat-input" rows={1} maxLength={MAX_LEN} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          placeholder={t('chat.placeholder')} className="input max-h-32 min-h-11 flex-1 resize-none rounded-[22px] py-2.5" />
        <Button type="submit" {...keepKeyboard} variant="primary" loading={busy} disabled={!text.trim() || !online} aria-label={t('dm.send')} className="!h-11 !w-11 !rounded-full !px-0" icon={<ArrowUp className="h-5 w-5" strokeWidth={2.6} aria-hidden />} />
      </form>
    </div>
  );
}
