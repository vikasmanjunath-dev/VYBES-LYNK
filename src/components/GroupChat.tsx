import { readSession, writeSession } from '../lib/sessionState';
import { deviceLocale } from '../lib/badgeText';
import { hasLink, Linkify } from '../lib/linkify';
import { searchMessages } from '../lib/chatSearch';
import { ArrowUp, Bell, BellOff, Copy, Flag, MessageCircle, Search, Trash2, VolumeX } from 'lucide-react';
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useLiveTick } from '../hooks/useLiveQuery';
import { isString, useSessionState } from '../hooks/useSessionState';
import { api } from '../lib/api';
import { useEarlier } from '../hooks/useEarlier';
import { EarlierButton } from './EarlierButton';
import { CharsLeft } from './CharsLeft';
import { DayMark } from './DayMark';
import { JumpButton } from './JumpButton';
import { firstUnreadInGroup } from '../lib/chatUnread';
import { useOnline } from '../hooks/useOnline';
import { useT } from '../hooks/useT';
import { useSingleFlight } from '../hooks/useSingleFlight';
import { friendlyMessage } from '../lib/errors';
import type { GroupMessage, GroupScope } from '../lib/types';
import { ChatPhoto, PHOTO_PLACEHOLDER, PhotoSender } from './ChatPhoto';
import { focusBubble, MessageBubble } from './MessageBubble';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { TextAreaField } from './ui/Field';
import { Modal } from './ui/Modal';
import { keepKeyboard } from '../lib/keepKeyboard';

const POLL = { activeMs: 5000, idleMs: 30_000, idleAfterMs: 120_000 } as const;
const fmt = (iso: string) => new Date(iso).toLocaleTimeString(deviceLocale(), { hour: 'numeric', minute: '2-digit' });

/** Chat for the people in a circle, an event or an accepted team-up. Render it only for members. */
export function GroupChat({ scope, id, title: given }: { scope: GroupScope; id: string; title?: string }) {
  const { toast } = useToast();
  // Messages and errors carry the chat they belong to, so another chat's conversation is never shown in this one.
  const [thread, setThread] = useState<{ key: string; rows: GroupMessage[] } | null>(null);
  const rows = thread?.key === `${scope}:${id}` ? thread.rows : null;
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const error = failure?.key === `${scope}:${id}` ? failure.message : null;
  const [text, setText] = useSessionState(`draft:${scope}:${id}`, '', isString, (v) => v === '');
  const [, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [reporting, setReporting] = useState<GroupMessage | null>(null);
  const [reason, setReason] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const fetchBefore = useCallback((before: string) => api.groupChat.list(scope, id, before), [scope, id]);
  const earlier = useEarlier(rows, fetchBefore, `${scope}:${id}`);
  const shown = earlier.all;
  const [find, setFind] = useState<string | null>(null);   // null = search closed
  // removed messages have no text left to match
  const visible = find?.trim() ? searchMessages((shown ?? []).filter((m) => !m.deleted), find) : (shown ?? []);
  const stick = useRef(true);
  const { t } = useT();
  const title = given ?? t('gc.title');
  const online = useOnline();
  const key = `${scope}:${id}`;
  const scroller = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLLIElement>(null);
  const [away, setAway] = useState(false);
  // Fixed when the chat is opened (before it is marked read) and kept until you leave.
  const [divider, setDivider] = useState<{ key: string; msg: string | null } | null>(null);
  const opened = useRef('');
  const jumped = useRef('');
  const checkAway = (el: HTMLElement) => { stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; setAway(!stick.current); };
  const toLatest = () => { const el = scroller.current; stick.current = true; setAway(false); if (el) el.scrollTop = el.scrollHeight; };

  // Unknown until the server says: a muted chat must not be shown as ringing because the request failed.
  const [pref, setPref] = useState<{ key: string; on: boolean }>();
  const known = useRef('');
  const notify = pref?.key === `${scope}:${id}` ? pref.on : null;
  const setNotify = (on: boolean) => setPref({ key: `${scope}:${id}`, on });

  const load = useCallback(async () => {
    try {
      const first = opened.current !== `${scope}:${id}`;
      const key = `${scope}:${id}`;
      const [list, unread] = await Promise.all([api.groupChat.list(scope, id), first || known.current !== key ? api.groupChat.unread().catch(() => null) : null]);
      if (unread) { known.current = key; setPref({ key, on: unread.find((g) => g.scope === scope && g.scope_id === id)?.notify ?? true }); }
      if (first && opened.current !== key) {   // a second load racing the first must not overwrite the line
        opened.current = `${scope}:${id}`;
        setDivider({ key: opened.current, msg: firstUnreadInGroup(list, unread?.find((g) => g.scope === scope && g.scope_id === id)?.unread ?? 0) });
      }
      setThread({ key, rows: list }); setFailure(null);
    }
    catch (e) { setFailure({ key: `${scope}:${id}`, message: friendlyMessage(e) }); }
  }, [scope, id]);
  useLiveTick(async () => { await load(); void api.groupChat.markRead(scope, id).catch(() => undefined); },
    { key: `${scope}:${id}`, poll: POLL, signals: [(cb) => api.groupChat.subscribe(scope, id, cb)] });
  useEffect(() => {
    const el = scroller.current;
    if (line.current && el && jumped.current !== divider?.msg) {
      jumped.current = divider?.msg ?? '';
      el.scrollTop += line.current.getBoundingClientRect().top - el.getBoundingClientRect().top;   // moves the chat box only, not the page
      checkAway(el);
    } else if (stick.current) endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [rows, divider]);
  // closing search puts the full list back: return to the newest message if that is where the reader was
  const searched = useRef(false);
  useEffect(() => {
    const el = scroller.current;
    if (find === null && searched.current && stick.current && el) el.scrollTop = el.scrollHeight;
    searched.current = find !== null;
  }, [find]);

  const once = useSingleFlight(); // a double tap on Report or Delete acts once
  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !navigator.onLine) return;   // Enter key too: keep the text instead of failing
    setText('');   // clear at once so a quick second message is never lost or sent twice
    setBusy(true);
    try { await api.groupChat.send(scope, id, body); toLatest(); await load(); }
    catch (err) {
      // keep both the failed message and anything typed since, even if the chat was left meanwhile
      const key = `draft:${scope}:${id}`;
      const back = (now: string) => (now ? `${body}\n${now}` : body);
      writeSession(key, back(readSession(key, '', isString)), (v) => v === '');
      setText(() => readSession(key, body, isString));
      toast({ title: friendlyMessage(err), tone: 'error' }); }
    finally { setBusy(false); }
  }
  const act = (fn: () => Promise<void>, ok: string) => once(async () => {
    try { await fn(); toast({ title: ok, tone: 'success' }); setOpen(null); await load(); }
    catch (err) { toast({ title: friendlyMessage(err), tone: 'error' }); }
  });

  return (
    <section className="mt-5" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted"><MessageCircle className="h-4 w-4" aria-hidden /> {title}</h2>
        <div className="ml-auto flex items-center gap-2">
        <button type="button" aria-label={t(find === null ? 'cs.open' : 'cs.close')} aria-expanded={find !== null} onClick={() => setFind((v) => (v === null ? '' : null))}
          className="hit44 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-[rgb(var(--fill)/0.14)]"><Search className="h-[18px] w-[18px]" aria-hidden /></button>
        <button type="button" disabled={notify === null} aria-pressed={notify === false} aria-label={t(notify === false ? 'gc.unmute' : 'gc.mute')} className="hit44 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-[rgb(var(--fill)/0.14)] disabled:opacity-40"
          onClick={() => { const next = !notify; setNotify(next); void api.groupChat.setNotify(scope, id, next).catch((e) => { setNotify(!next); toast({ title: friendlyMessage(e), tone: 'error' }); }); }}>
          {notify !== false ? <Bell className="h-[18px] w-[18px]" aria-hidden /> : <BellOff className="h-[18px] w-[18px]" aria-hidden />}
        </button>
        </div>
      </div>
      {find !== null && (
        <div className="mb-2">
          <input type="search" maxLength={80} autoFocus value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setFind(null); }} aria-label={t('cs.open')} placeholder={t('cs.open')} className="input min-h-11 w-full" />
          {find.trim() && <p role="status" className="mt-1 px-1 text-[0.8125rem] text-muted">{t('cs.found').replace('{n}', String(visible.length))}{earlier.hasMore && ` · ${t('cs.loaded')}`}</p>}
        </div>
      )}
      <div className="card overflow-hidden">
        <div className="relative">
        <div ref={scroller} className="max-h-80 min-h-24 overflow-y-auto p-3" onScroll={(e) => checkAway(e.currentTarget)}>
          {error && rows === null ? <p className="text-sm text-danger" role="alert">{error}</p>
            : rows === null ? <p className="text-sm text-muted">{t('gc.loading')}</p>
            : rows.length === 0 ? <p className="text-sm text-muted">{t('dm.groupEmpty')}</p>
            : (
              <>
              <EarlierButton show={earlier.hasMore} busy={earlier.busy} load={earlier.load} scroller={scroller} />
              <ul className="space-y-2.5" data-testid="group-messages">
                {visible.map((m, i) => (
                  <Fragment key={m.id}>
                  {divider?.key === key && divider.msg === m.id && (
                    <li ref={line} data-testid="unread-divider" className="flex items-center gap-2 text-[0.8125rem] font-semibold text-accent">
                      <span aria-hidden className="h-px flex-1 bg-line" />{t('chat.unread')}<span aria-hidden className="h-px flex-1 bg-line" />
                    </li>
                  )}
                  <li className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
                    <DayMark at={m.created_at} previous={visible[i - 1]?.created_at} />
                    {m.deleted ? <p className="text-[0.8125rem] italic text-muted">{t('dm.removed')}</p> : (
                      <>
                        {!m.mine && (
                          <Link to={`/u/${m.sender_id}`} className="mb-0.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted hover:text-accent">
                            <Avatar name={m.sender_name} id={m.sender_id} url={m.sender_avatar} size="xs" />{m.sender_name}
                          </Link>
                        )}
                        <MessageBubble open={open === m.id} onToggle={() => setOpen(open === m.id ? null : m.id)}
                          linked={hasLink(m.body)}
                      photo={m.image_path ? <ChatPhoto path={m.image_path} mine={m.mine} /> : null}
                          className={`max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2 text-left text-[1rem] leading-snug ${m.mine ? 'rounded-br-md bg-grad text-white' : 'rounded-bl-md bg-[rgb(var(--fill)/0.14)] text-ink'}`}>
                          {!(m.image_path && m.body === PHOTO_PLACEHOLDER) && <Linkify text={m.body} query={find} />}
                          <span className={`mt-0.5 block text-right text-[0.6875rem] ${m.mine ? 'text-white/85' : 'text-muted'}`}>{fmt(m.created_at)}</span>
                          {m.image_path && <span className="sr-only">. {t('gc.actions')}</span>}
                        </MessageBubble>
                        {open === m.id && (
                          <span className="mt-1 flex flex-wrap gap-1.5">
                            {!(m.image_path && m.body === PHOTO_PLACEHOLDER) && <Button size="sm" variant="ghost" icon={<Copy className="h-4 w-4" aria-hidden />} onClick={() => { setOpen(null); void navigator.clipboard.writeText(m.body).then(() => toast({ title: t('chat.copied'), tone: 'success' }), () => toast({ title: friendlyMessage(null), tone: 'error' })); }}>{t('chat.copy')}</Button>}
                            {!m.mine && <Button size="sm" variant="ghost" icon={<Flag className="h-4 w-4" aria-hidden />} onClick={(e) => { focusBubble(e.currentTarget); setReporting(m); setOpen(null); }}>{t('dm.repBtn')}</Button>}
                            {!m.mine && <Button size="sm" variant="ghost" icon={<VolumeX className="h-4 w-4" aria-hidden />} onClick={() => void act(() => api.safety.mute(m.sender_id), t('gc.muted').replace('{name}', m.sender_name))}>{t('dm.muteBtn')}</Button>}
                            {m.can_delete && <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => void act(() => api.groupChat.remove(m.id), t('dm.removed'))}>{t('dm.delBtn')}</Button>}
                          </span>
                        )}
                      </>
                    )}
                  </li>
                  </Fragment>
                ))}
              </ul>
              </>
            )}
          <div ref={endRef} />
        </div>
          <JumpButton away={away} onJump={toLatest} className="bottom-2 right-3" rows={(shown ?? []).map((m) => ({ id: m.id, theirs: !m.mine }))} />
        </div>
        {!online && <p role="status" data-testid="send-offline" className="px-4 py-1 text-[0.8125rem] font-semibold text-muted">{t('dm.offline')}</p>}
        <CharsLeft length={text.length} max={1000} />
        <form onSubmit={send} className="flex items-end gap-2 border-t-[0.5px] border-line p-2.5" aria-label={t('gc.sendForm')}>
          <PhotoSender onSend={async (photo, caption) => { await api.groupChat.sendImage(scope, id, photo, caption); stick.current = true; await load(); }} />
          <label className="sr-only" htmlFor={`gc-${id}`}>{t('dm.msg')}</label>
          <textarea id={`gc-${id}`} rows={1} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
            placeholder={t('dm.groupPh')} className="input max-h-28 min-h-11 flex-1 resize-none rounded-[22px] py-2.5" />
          <Button type="submit" {...keepKeyboard} variant="primary" disabled={!text.trim() || !online} aria-label={t('dm.send')} className="!h-11 !w-11 !rounded-full !px-0" icon={<ArrowUp className="h-5 w-5" strokeWidth={2.6} aria-hidden />} />
        </form>
      </div>
      <Modal open={!!reporting} onClose={() => setReporting(null)} title={t('dm.report')}>
        <TextAreaField label={t('bd.repQ')} rows={3} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} hint={t('gc.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setReporting(null)}>{t('safe.cancel')}</Button>
          <Button disabled={reason.trim().length < 3} onClick={() => { const m = reporting;
            // closes only on success: after a failure the typed reason stays for another try
            if (m) void act(async () => { await api.groupChat.report(m.id, reason); setReporting(null); setReason(''); }, t('bd.sent')); }}>{t('safe.send')}</Button>
        </div>
      </Modal>
    </section>
  );
}
