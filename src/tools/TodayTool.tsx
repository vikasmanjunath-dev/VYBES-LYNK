import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useDownload } from '../hooks/useDownload';
import { useMinuteTick } from '../hooks/useMinuteTick';
import { useToolT } from '../hooks/useToolT';
import { api } from '../lib/api';
import { icsFile } from '../lib/ics';
import { shareOrCopy } from '../lib/share';
import { dayName, fmtMin, fmtRange, sortSlots } from '../lib/timetable';
import { classesToIcs } from '../lib/tools/classIcs';
import { isoDay, weekday } from '../lib/tools/dates';
import type { Due } from '../lib/tools/dues';
import { freeText, morningText } from '../lib/tools/freeText';
import { agenda, nextClass, roomKey } from '../lib/tools/today';
import type { Exam } from './ExamsTool';
import { List, Row, Stat, ToolShell, useTool } from './kit';

export default function TodayTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const download = useDownload();
  useMinuteTick();
  const tables = useAsync(() => api.timetable.get(), []);
  const going = useAsync(() => api.events.list({ scope: 'going' }), []);
  const [dues] = useTool<Due[]>('due', []);
  const [exams] = useTool<Exam[]>('exams', []);
  const [rooms, setRooms] = useTool<Record<string, string>>('rooms', {});
  const slots = tables.data?.slots ?? [];
  const today = isoDay();
  const items = agenda(slots, going.data ?? [], dues, exams, rooms, today, weekday(today), tt('td_class'));
  const nc = nextClass(slots);
  const none = !!tables.data && !slots.length;
  const share = async (text: string) => {
    if (!slots.length) return toast({ title: tt('td_no_tt'), tone: 'error' });
    if ((await shareOrCopy({ text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' });
  };
  return (
    <ToolShell title="td_title" sub="td_sub">
      {(tables.error || going.error) && <ErrorState message={tables.error ?? going.error!} onRetry={() => { tables.reload(); going.reload(); }} />}
      {none && <p className="card p-4">{tt('td_no_tt')}</p>}
      {nc && <Stat>{nc.state === 'now' ? tt('td_now', { n: nc.minutes }) : nc.state === 'later' ? tt('td_next', { n: nc.minutes }) : `${tt(nc.dayOffset === 1 ? 'd_tomorrow' : 'td_later')}: ${dayName(nc.slot.day)} ${fmtMin(nc.slot.start)}`}{rooms[roomKey(nc.slot)] ? ` · ${rooms[roomKey(nc.slot)]}` : ''}</Stat>}
      {!!tables.data && !items.length && <p className="px-1 text-muted">{tt('td_free')}</p>}
      <List>{items.map((i, n) => <Row key={n} title={i.label} note={`${i.at < 0 ? tt('d_today') : fmtMin(i.at)}${i.note ? ` · ${i.note}` : ''}`} />)}</List>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void share(freeText(slots, tt('fr_head')))}>{tt('fr_share')}</Button>
        <Button onClick={() => void share(morningText(items, tt('fr_morning')))}>{tt('fr_morning')}</Button>
        <Button onClick={() => (slots.length || exams.length ? void download('classes.ics', icsFile(classesToIcs(slots, rooms, exams, new Date(), tt('ics_label')))) : toast({ title: tt('td_no_tt'), tone: 'error' }))}>{tt('ics_add')}</Button>
      </div>
      {slots.length > 0 && (
        <details className="card p-4">
          <summary className="min-h-11 cursor-pointer font-semibold">{tt('td_room')}</summary>
          {sortSlots(slots).map((s) => (
            <label key={roomKey(s)} className="flex min-h-11 items-center gap-2 text-[0.875rem]">
              <span className="w-44">{dayName(s.day)} {fmtRange(s)}</span>
              <input className="min-h-11 flex-1 rounded-lg bg-transparent px-2" maxLength={40} value={rooms[roomKey(s)] ?? ''} onChange={(e) => setRooms({ ...rooms, [roomKey(s)]: e.target.value })} />
            </label>
          ))}
        </details>
      )}
    </ToolShell>
  );
}
