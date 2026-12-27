import { CalendarClock, CalendarPlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { icsFile, icsName, TIMETABLE_WEEKS, timetableToIcs } from '../lib/ics';
import { friendlyMessage } from '../lib/errors';
import { copyDay, dayName, DAYS, fmtRange, fromInput, MAX_SLOTS, sortSlots, validSlot } from '../lib/timetable';
import type { FreeWindow, TimetableSlot } from '../lib/types';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { ErrorState, Spinner } from './ui/Feedback';
import { SelectField } from './ui/Field';
import { Toggle } from './ui/Toggle';
import { useDownload } from '../hooks/useDownload';

const same = (a: TimetableSlot[], b: TimetableSlot[]) => JSON.stringify(sortSlots(a)) === JSON.stringify(sortSlots(b));

interface Person { id: string; full_name: string; avatar_url: string | null }

function Overlap({ connections, withId }: { connections: Person[]; withId?: string | null }) {
  const { t: tr } = useT();
  const { toast } = useToast();
  const [who, setWho] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [res, setRes] = useState<FreeWindow[] | null>(null);
  const asked = useRef(0);
  async function find(c: Person) {
    const mine = ++asked.current;   // answers can arrive out of order: only the latest tap counts
    setBusy(c.id); setWho(c.id); setRes(null);
    try {
      const windows = await api.timetable.overlap(c.id);
      if (mine === asked.current) setRes(windows);
    } catch (e) {
      if (mine !== asked.current) return;
      setWho(null); toast({ title: (e as { code?: string })?.code === 'unavailable' ? tr('tt.noShare').replace('{name}', c.full_name) : friendlyMessage(e), tone: 'error' });
    } finally { if (mine === asked.current) setBusy(null); }
  }
  const asked0 = useRef(false);
  const linked = connections.find((c) => c.id === withId);   // came from that person's profile
  useEffect(() => {
    if (!linked || asked0.current) return;
    asked0.current = true; void find(linked);
  });
  const person = connections.find((c) => c.id === who);
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold">{tr('tt.meet')}</h3>
      {connections.length === 0 ? <p className="text-sm text-muted">{tr('tt.noConn')}</p> : (
        <ul className="space-y-2">
          {connections.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <Avatar name={c.full_name} id={c.id} url={c.avatar_url} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[0.9375rem]">{c.full_name}</span>
              <Button size="sm" variant="secondary" loading={busy === c.id} aria-label={tr('tt.findAria').replace('{name}', c.full_name)} onClick={() => void find(c)}>{tr('tt.free')}</Button>
            </li>
          ))}
        </ul>
      )}
      {res && person && (
        <div className="rounded-xl bg-[rgb(var(--fill)/var(--fill-a))] p-3" data-testid="overlap-result" aria-live="polite">
          <p className="mb-1 text-sm font-semibold">{tr('tt.together').replace('{name}', person.full_name)}</p>
          {res.length === 0 ? <p className="text-sm text-muted">{tr('tt.noFree')}</p> : (
            <ul className="space-y-0.5 text-[0.9375rem]">
              {res.map((w, i) => <li key={i}><span className="font-semibold">{dayName(w.day)}</span> {fmtRange(w)}</li>)}
            </ul>
          )}
          <p className="mt-2 text-[0.75rem] text-muted">{tr('tt.onlyFree')}</p>
        </div>
      )}
    </div>
  );
}

export function TimetablePanel({ withId }: { withId?: string | null } = {}) {
  const download = useDownload();
  const { toast } = useToast();
  const { t: tr } = useT();
  const tt = useAsync(() => api.timetable.get(), []);
  const { userId } = useAuth();
  const social = useSocial();
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [share, setShare] = useState(false);
  const [day, setDay] = useState('0'); const [from, setFrom] = useState('09:00'); const [to, setTo] = useState('10:00');
  const [copyFrom, setCopyFrom] = useState('0'); const [copyTo, setCopyTo] = useState('1');
  const [saving, setSaving] = useState(false); const [sharing, setSharing] = useState(false);
  useEffect(() => { if (tt.data) { setSlots(sortSlots(tt.data.slots)); setShare(tt.data.share); } }, [tt.data]);

  if (tt.error) return <ErrorState message={tt.error} onRetry={tt.reload} />;
  if (!tt.data) return <Spinner label={tr('tt.loading')} />;
  const dirty = !same(slots, tt.data.slots);
  const draft: TimetableSlot = { day: Number(day), start: fromInput(from) ?? -1, end: fromInput(to) ?? -1 };
  const draftOk = validSlot(draft);

  async function save() {
    setSaving(true);
    try { await api.timetable.save(slots); toast({ title: tr('tt.saved'), tone: 'success' }); tt.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setSaving(false); }
  }
  async function toggle(on: boolean) {
    setSharing(true);
    try { await api.timetable.setShare(on); setShare(on); toast({ title: tr(on ? 'tt.on' : 'tt.off'), tone: 'success' }); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setSharing(false); }
  }
  const accepted: Person[] = social.connected.flatMap((c) => {
    const p = social.people[c.requester_id === userId ? c.receiver_id : c.requester_id];
    return p ? [{ id: p.id, full_name: p.full_name, avatar_url: p.avatar_url }] : [];
  });

  return (
    <section aria-label={tr('st.tt')} className="space-y-4">
      <p className="text-sm text-muted">{tr('tt.intro')}</p>
      <div className="card flex items-center gap-3 p-4">
        <CalendarClock className="h-5 w-5 shrink-0 text-muted" aria-hidden />
        <span className="flex-1 text-[0.9375rem] font-semibold" aria-hidden>{tr('tt.let')}</span>
        <Toggle label={tr('tt.let')} checked={share} busy={sharing} onChange={(v) => void toggle(v)} />
      </div>

      <div className="card space-y-3 p-4">
        <h3 className="text-sm font-bold">{tr('tt.mine')}</h3>
        {slots.length === 0 ? <p className="text-sm text-muted">{tr('tt.nothing')}</p> : (
          <ul className="space-y-1" data-testid="slot-list">
            {slots.map((s, i) => (
              <li key={`${s.day}-${s.start}-${i}`} className="flex items-center gap-2 text-[0.9375rem]">
                <span className="w-10 font-semibold">{dayName(s.day)}</span><span className="flex-1">{fmtRange(s)}</span>
                <Button variant="ghost" size="sm" aria-label={tr('tt.remove').replace('{slot}', `${dayName(s.day)} ${fmtRange(s)}`)} icon={<Trash2 className="h-4 w-4" aria-hidden />} onClick={() => setSlots(slots.filter((_, j) => j !== i))} />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-24"><SelectField label={tr('tt.day')} value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.map((d, i) => <option key={d} value={i}>{dayName(i)}</option>)}</SelectField></div>
          <label className="text-sm font-semibold">{tr('tt.from')}<input type="time" step={300} className="input mt-1 block h-11 w-[7.5rem]" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-sm font-semibold">{tr('tt.to')}<input type="time" step={300} className="input mt-1 block h-11 w-[7.5rem]" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <Button size="sm" variant="secondary" disabled={!draftOk || slots.length >= MAX_SLOTS} icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setSlots(sortSlots([...slots, draft]))}>{tr('tt.add')}</Button>
        </div>
        <p className="text-[0.75rem] text-muted">{tr('tt.range')}</p>
        {slots.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-28"><SelectField label={tr('tt.copyFrom')} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>{DAYS.map((d, i) => <option key={d} value={i}>{dayName(i)}</option>)}</SelectField></div>
            <div className="w-28"><SelectField label={tr('tt.copyTo')} value={copyTo} onChange={(e) => setCopyTo(e.target.value)}>{DAYS.map((d, i) => <option key={d} value={i}>{dayName(i)}</option>)}</SelectField></div>
            <Button size="sm" variant="secondary" disabled={same(copyDay(slots, Number(copyFrom), Number(copyTo)), slots)} onClick={() => setSlots(copyDay(slots, Number(copyFrom), Number(copyTo)))}>{tr('tt.copyDay')}</Button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {slots.length > 0 && <Button variant="ghost" icon={<CalendarPlus className="h-4 w-4" aria-hidden />} onClick={() => void download(icsName('timetable'), icsFile(timetableToIcs(slots, tr('tt.class'))))}>{tr('tt.ics')}</Button>}
          <Button loading={saving} disabled={!dirty} onClick={() => void save()}>{tr('tt.save')}</Button>
        </div>
        {slots.length > 0 && <p className="text-right text-[0.75rem] text-muted">{tr('tt.icsHint').replace('{n}', String(TIMETABLE_WEEKS))}</p>}
      </div>

      <div className="card p-4"><Overlap connections={accepted} withId={withId} /></div>
    </section>
  );
}
