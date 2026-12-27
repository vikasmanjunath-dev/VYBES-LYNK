import { useEffect, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Segmented } from '../components/ui/Chip';
import { TextAreaField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { elapsed, mmss } from '../lib/tools/clock';
import { pickNext } from '../lib/tools/interview';
import { Form, List, Row, Stat, ToolShell, useTool } from './kit';

const FIXED = ['iv_q1', 'iv_q2', 'iv_q3', 'iv_q4', 'iv_q5', 'iv_q6', 'iv_q7', 'iv_q8', 'iv_q9', 'iv_q10'] as const;

export default function InterviewTool() {
  const tt = useToolT();
  const [d, set] = useTool<{ own: string[]; notes: Record<string, string> }>('interview', { own: [], notes: {} });
  const all = [...FIXED.map((k) => [k, tt(k)] as const), ...d.own.map((q) => [q, q] as const)];
  const [at, setAt] = useState(0);
  const [len, setLen] = useState<'60' | '120'>('60');
  const [from, setFrom] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (from === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [from]);
  const left = from === null ? Number(len) : Math.max(0, Number(len) - elapsed(from, now));
  const [key, text] = all[at] ?? all[0]!;
  return (
    <ToolShell title="iv_title" sub="iv_sub">
      <Stat>{text}</Stat>
      <Segmented label={tt('iv_time')} value={len} onChange={setLen} options={[{ value: '60', label: '60' }, { value: '120', label: '120' }]} />
      <p role="timer" className="text-center text-title2 tabular-nums">{mmss(left)}</p>
      <div className="flex justify-center gap-2">
        <Button variant="primary" onClick={() => { const t = Date.now(); setNow(t); setFrom(t); }}>{tt('fo_start')}</Button>
        <Button onClick={() => { setAt(pickNext(all.length, at)); setFrom(null); }}>{tt('iv_next')}</Button>
      </div>
      <TextAreaField label={tt('iv_note')} maxLength={2000} value={d.notes[key] ?? ''} onChange={(e) => set({ ...d, notes: { ...d.notes, [key]: e.target.value } })} />
      <List>{d.own.map((q) => <Row key={q} title={q} onDel={() => { setAt(0); set({ ...d, own: d.own.filter((x) => x !== q) }); }} />)}</List>
      <Form fields={[{ k: 'q', label: tt('iv_own'), max: 200 }]} onAdd={(v) => !!v.q && !d.own.includes(v.q) && d.own.length < 50 && set({ ...d, own: [...d.own, v.q] })} />
    </ToolShell>
  );
}
