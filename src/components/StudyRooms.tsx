import { LogOut, Plus, Timer, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { canKeepAwake, useKeepAwake } from '../hooks/useKeepAwake';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { clock, phaseAlert, timerAt } from '../lib/studyTimer';
import type { StudyRoom, StudyRoomDraft } from '../lib/types';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from './ui/Feedback';
import { TextField } from './ui/Field';
import { Modal } from './ui/Modal';
import { Toggle } from './ui/Toggle';

/** Ticks once a second so every phone shows the same countdown (derived from the room's start time). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

const AWAKE_KEY = 'vl-keep-awake';
const wantsAwake = () => { try { return localStorage.getItem(AWAKE_KEY) === '1'; } catch { return false; } };

/** Opt-in: the screen stays on during focus time while the room is open. The choice is remembered on this device. */
function KeepAwake({ focusing }: { focusing: boolean }) {
  const { t: tr } = useT();
  const [on, setOn] = useState(wantsAwake);
  useKeepAwake(on && focusing);
  if (!canKeepAwake()) return null;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[0.9375rem] font-semibold" aria-hidden>{tr('st.awake')}</span>
      <Toggle label={tr('st.awake')} checked={on} onChange={(v) => { setOn(v); try { localStorage.setItem(AWAKE_KEY, v ? '1' : '0'); } catch { /* not remembered */ } }} />
    </div>
  );
}

function TimerFace({ room }: { room: StudyRoom }) {
  const { t: tr } = useT();
  const now = useNow();
  const t = timerAt(room.started_at, room.focus_min, room.break_min, now);
  const pct = Math.round((1 - t.remainingMs / t.phaseMs) * 100);
  const { toast } = useToast();
  const last = useRef<'focus' | 'break' | null>(null);
  useEffect(() => {
    const msg = phaseAlert(last.current, t.phase);
    last.current = t.phase;
    if (msg) { toast({ title: tr(t.phase === 'break' ? 'st.toBreak' : 'st.toFocus'), tone: 'success' }); navigator.vibrate?.(200); }
  }, [t.phase, toast, tr]);
  return (
    <div className="rounded-xl bg-[rgb(var(--fill)/var(--fill-a))] p-4 text-center" data-testid="room-timer">
      <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-ink/80">{t.phase === 'focus' ? tr('st.round').replace('{n}', String(t.cycle)) : tr('st.breakL')}</p>
      <p className="my-1 text-5xl font-extrabold tabular-nums" role="timer" aria-label={tr(t.phase === 'focus' ? 'st.focusLeft' : 'st.breakLeft')}>{clock(t.remainingMs)}</p>
      <div className="mx-auto h-1.5 max-w-[16rem] overflow-hidden rounded-full bg-ink/10" aria-hidden><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
      <div className="mx-auto mt-3 max-w-[16rem] text-left"><KeepAwake focusing={t.phase === 'focus'} /></div>
    </div>
  );
}

function RoomDialog({ room, onClose, onChanged }: { room: StudyRoom; onClose: () => void; onChanged: () => void }) {
  const { toast } = useToast();
  const { t: tr } = useT();
  const [busy, setBusy] = useState(false);
  const people = useLiveQuery(() => api.study.members(room.id), [room.id], { poll: { activeMs: 15_000, idleMs: 60_000, idleAfterMs: 60_000 } });
  const fail = (e: unknown) => toast({ title: friendlyMessage(e), tone: 'error' });
  async function run(fn: () => Promise<void>, done: string) {
    setBusy(true);
    try { await fn(); toast({ title: done, tone: 'success' }); onChanged(); onClose(); } catch (e) { fail(e); setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={room.name}>
      <div className="space-y-3">
        <p className="text-sm text-muted">{room.subject ? `${room.subject} · ` : ''}{tr('st.mins').replace('{f}', String(room.focus_min)).replace('{b}', String(room.break_min))}</p>
        <TimerFace room={room} />
        <h3 className="text-sm font-bold">{tr('st.inRoom').replace('{n}', String(people.data?.length ?? room.member_count))}</h3>
        <ul className="space-y-2" data-testid="room-members">
          {(people.data ?? []).map((p) => (
            <li key={p.user_id} className="flex items-center gap-2">
              <Avatar name={p.full_name} id={p.user_id} url={p.avatar_url} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[0.9375rem]">{p.is_me ? tr('fd.you') : <Link to={`/u/${p.user_id}`} className="hover:underline">{p.full_name}</Link>}<span className="text-muted"> · {p.branch}, {tr('find.s.year').replace('{n}', String(p.year)).toLowerCase()}</span></span>
              {p.is_host && <span className="text-[0.75rem] font-semibold text-muted">{tr('st.host')}</span>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {room.is_host && <Button variant="secondary" loading={busy} onClick={() => void run(() => api.study.close(room.id), tr('st.closed'))}>{tr('st.close')}</Button>}
          <Button variant="secondary" loading={busy} icon={<LogOut className="h-4 w-4" aria-hidden />} onClick={() => void run(() => api.study.leave(room.id), tr('st.left'))}>{tr('st.leave')}</Button>
        </div>
      </div>
    </Modal>
  );
}

function NewRoom({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { toast } = useToast();
  const { t: tr } = useT();
  const [name, setName] = useState(''); const [subject, setSubject] = useState('');
  const [mode, setMode] = useState<'25-5' | '50-10'>('25-5');
  const [busy, setBusy] = useState(false);
  async function create() {
    const d: StudyRoomDraft = { name, subject, focus_min: mode === '25-5' ? 25 : 50, break_min: mode === '25-5' ? 5 : 10 };
    setBusy(true);
    try { await api.study.create(d); toast({ title: tr('st.opened'), body: tr('st.openedB'), tone: 'success' }); onCreated(); onClose(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); setBusy(false); }
  }
  return (
    <Modal open onClose={() => !busy && onClose()} title={tr('st.startT')}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <TextField label={tr('st.name')} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} data-autofocus />
        <TextField label={tr('st.subject')} maxLength={30} value={subject} onChange={(e) => setSubject(e.target.value)} hint={tr('st.noLinks')} />
        <div>
          <p className="mb-1 text-sm font-semibold">{tr('st.timer')}</p>
          <Segmented<'25-5' | '50-10'> label={tr('st.timer')} value={mode} onChange={setMode} options={[{ value: '25-5', label: `25 + 5 ${tr('st.minShort')}` }, { value: '50-10', label: `50 + 10 ${tr('st.minShort')}` }]} />
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onClose} disabled={busy}>{tr('bd.cancel')}</Button>
          <Button loading={busy} disabled={name.trim().length < 3} onClick={() => void create()}>{tr('st.openRoom')}</Button>
        </div>
      </fieldset>
    </Modal>
  );
}

export function StudyRooms() {
  const { toast } = useToast();
  const { t: tr } = useT();
  const list = useLiveQuery(() => api.study.rooms(), [], { poll: { activeMs: 20_000, idleMs: 120_000, idleAfterMs: 120_000 } });
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const rooms = list.data ?? [];
  const [find, setFind] = useState('');
  const q = rooms.length >= 6 ? find.trim().toLowerCase() : '';
  const shown = q ? rooms.filter((r) => `${r.name} ${r.subject}`.toLowerCase().includes(q)) : rooms;
  const error = list.data === null ? list.error : null;   // a failed refresh keeps the rooms (and an open room) on screen
  const open = rooms.find((r) => r.id === openId) ?? null;

  async function join(r: StudyRoom) {
    setJoining(r.id);
    try { if (!r.is_member) await api.study.join(r.id); list.reload(); setOpenId(r.id); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); list.reload(); }
    finally { setJoining(null); }
  }

  return (
    <section aria-label={tr('st.roomsAria')} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{tr('st.intro')}</p>
        <Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>{tr('st.start')}</Button>
      </div>
      {rooms.length >= 6 && <input type="search" maxLength={80} className="input h-11 w-full" aria-label={tr('st.findRoom')} placeholder={tr('st.findRoom')} value={find} onChange={(e) => setFind(e.target.value)} />}
      {rooms.length > 0 && shown.length === 0 && <p className="px-1 text-sm text-muted">{tr('st.noRoom')}</p>}
      {error ? <ErrorState message={error} onRetry={list.reload} />
        : list.loading && list.data === null ? <CardSkeletons count={2} />
        : rooms.length === 0 ? <EmptyState icon={<Timer className="h-6 w-6" aria-hidden />} title={tr('st.none')} action={<Button size="sm" onClick={() => setCreating(true)}>{tr('st.start')}</Button>}>{tr('st.noneH')}</EmptyState>
        : (
          <ul className="space-y-3" data-testid="room-list">
            {shown.map((r) => {
              const t = timerAt(r.started_at, r.focus_min, r.break_min);
              return (
                <li key={r.id} className="card flex items-center gap-3 p-4" data-testid="room-card">
                  <Avatar name={r.host_name} id={r.host_id} url={r.host_avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="truncate text-[0.8125rem] text-muted">{r.subject ? `${r.subject} · ` : ''}{r.focus_min}+{r.break_min} {tr('st.minShort')} · {tr(t.phase === 'focus' ? 'st.focusing' : 'st.onBreak')}</p>
                    <p className="flex items-center gap-1 text-[0.8125rem] text-muted"><Users className="h-3.5 w-3.5" aria-hidden />{r.member_count} {tr(r.member_count === 1 ? 'st.person' : 'st.people')}{r.is_host ? tr('st.youHost') : ''}</p>
                  </div>
                  <Button size="sm" variant={r.is_member ? 'secondary' : 'primary'} loading={joining === r.id} onClick={() => void join(r)}>{tr(r.is_member ? 'st.open' : 'st.join')}</Button>
                </li>
              );
            })}
          </ul>
        )}
      {creating && <NewRoom onClose={() => setCreating(false)} onCreated={list.reload} />}
      {open && <RoomDialog room={open} onClose={() => setOpenId(null)} onChanged={list.reload} />}
    </section>
  );
}
