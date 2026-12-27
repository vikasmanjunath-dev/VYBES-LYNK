import { useEffect, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Chip';
import { useKeepAwake } from '../hooks/useKeepAwake';
import { useToolT } from '../hooks/useToolT';
import { isoDay } from '../lib/tools/dates';
import { minutesDone, stop, type Focus } from '../lib/tools/focus';
import { Stat, ToolShell, useTool } from './kit';

export default function FocusTool() {
  const tt = useToolT();
  const [f, set] = useTool<Focus>('focus', { startedAt: null, len: 25, log: {} });
  const [now, setNow] = useState(() => Date.now());
  const [rest, setRest] = useState(false);
  const running = f.startedAt !== null;
  const over = running && minutesDone(f, now) >= f.len;
  useKeepAwake(running);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (!over) return;
    set(stop(f, now, isoDay(new Date(f.startedAt!))));
    setRest(true);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = running ? Math.max(0, f.len * 60 - Math.floor((now - f.startedAt!) / 1000)) : f.len * 60;
  return (
    <ToolShell title="fo_title" sub="fo_sub">
      {!running && <Segmented label={tt('fo_len')} value={String(f.len)} onChange={(v) => set({ ...f, len: v === '50' ? 50 : 25 })} options={[{ value: '25', label: '25' }, { value: '50', label: '50' }]} />}
      <p className="card p-8 text-center text-largetitle tabular-nums" role="timer">{tt('fo_left', { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` })}</p>
      {running
        ? <Button full variant="danger" onClick={() => set(stop(f, Date.now(), isoDay()))}>{tt('fo_stop')}</Button>
        : <Button full variant="primary" onClick={() => { setRest(false); set({ ...f, startedAt: Date.now() }); }}>{tt('fo_start')}</Button>}
      {rest && <p className="card p-4 font-semibold" role="status">{tt('fo_break')}</p>}
      <Stat>{tt('fo_today', { n: f.log[isoDay()] ?? 0 })}</Stat>
    </ToolShell>
  );
}
