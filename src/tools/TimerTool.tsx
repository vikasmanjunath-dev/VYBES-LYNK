import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useKeepAwake } from '../hooks/useKeepAwake';
import { useToolT } from '../hooks/useToolT';
import { cue, elapsed, mmss } from '../lib/tools/clock';
import { List, Row, ToolShell } from './kit';

export default function TimerTool() {
  const tt = useToolT();
  const [min, setMin] = useState(0);
  const [from, setFrom] = useState<number | null>(null);
  const [kept, setKept] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const running = from !== null;
  useKeepAwake(running);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  const sec = kept + elapsed(from, now);
  const at = cue(sec, min * 60);
  const said = useRef<string | null>(null);
  useEffect(() => {
    if (at && said.current !== at) navigator.vibrate?.(200);
    said.current = at;
  }, [at]);
  return (
    <ToolShell title="tm_title" sub="tm_sub">
      <TextField label={tt('tm_len')} type="number" min={0} max={180} value={min || ''} onChange={(e) => setMin(Math.min(180, Math.max(0, Number(e.target.value))))} />
      <p role="timer" className={`card p-8 text-center text-largetitle tabular-nums ${at === 'up' ? 'text-danger' : at ? 'text-accent' : ''}`}>{mmss(sec)}</p>
      <p role="status" className="text-center text-title3">{at && tt(at === 'up' ? 'tm_up' : 'tm_wrap')}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {running
          ? <><Button variant="danger" onClick={() => { setKept(kept + elapsed(from, Date.now())); setFrom(null); }}>{tt('fo_stop')}</Button><Button onClick={() => setLaps([...laps, kept + elapsed(from, Date.now())])}>{tt('tm_lap')}</Button></>
          : <Button variant="primary" onClick={() => { const t = Date.now(); setNow(t); setFrom(t); }}>{tt('fo_start')}</Button>}
        <Button variant="ghost" onClick={() => { setFrom(null); setKept(0); setLaps([]); }}>{tt('tm_reset')}</Button>
      </div>
      <List>{laps.map((l, i) => <Row key={i} title={`${tt('tm_lap')} ${i + 1}`} note={mmss(l)} />)}</List>
    </ToolShell>
  );
}
