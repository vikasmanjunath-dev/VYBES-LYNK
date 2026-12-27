import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import { useToolT } from '../hooks/useToolT';
import { shareOrCopy } from '../lib/share';
import { Tick, ToolShell, useTool } from './kit';

export default function SafeWalkTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const [d, set] = useTool<{ contactName: string; leave: string; reach: string }>('safewalk', { contactName: '', leave: '', reach: '' });
  const [ticks, setTicks] = useState<string[]>([]);
  const leave = d.leave || tt('sw_def_leave'), reach = d.reach || tt('sw_def_reach');
  const send = async (text: string) => { if ((await shareOrCopy({ text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' }); };
  return (
    <ToolShell title="sw_title" sub="sw_sub">
      <p className="card p-4 font-semibold" role="note">{tt('sw_manual')}</p>
      <div className="card grid gap-3 p-4">
        <TextField label={tt('sw_name')} maxLength={60} value={d.contactName} onChange={(e) => set({ ...d, contactName: e.target.value })} />
        <TextField label={tt('sw_msg_leave')} maxLength={200} value={leave} onChange={(e) => set({ ...d, leave: e.target.value })} />
        <TextField label={tt('sw_msg_reach')} maxLength={200} value={reach} onChange={(e) => set({ ...d, reach: e.target.value })} />
      </div>
      <div className="card p-4">{(['battery', 'route', 'tell'] as const).map((k) => <Tick key={k} label={tt(`sw_check_${k}`)} checked={ticks.includes(k)} onChange={() => setTicks(ticks.includes(k) ? ticks.filter((x) => x !== k) : [...ticks, k])} />)}</div>
      <Button full variant="primary" onClick={() => void send(leave)}>{tt('sw_leave')}</Button>
      <Button full variant="success" onClick={() => void send(reach)}>{tt('sw_reach')}</Button>
      <Link to="/tools/help" className="inline-flex min-h-11 items-center font-semibold text-accent">{tt('hl_title')}</Link>
    </ToolShell>
  );
}
