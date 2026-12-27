import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { TextAreaField, TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { shuffle, teams } from '../lib/tools/pick';
import { ToolShell } from './kit';

export default function PickTool() {
  const tt = useToolT();
  const [text, setText] = useState('');
  const [k, setK] = useState(2);
  const [out, setOut] = useState<string[]>([]);
  const [bad, setBad] = useState(false);
  const names = text.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 100);
  const need = (f: () => string[]) => () => { setBad(!names.length); setOut(names.length ? f() : []); };
  return (
    <ToolShell title="pk_title" sub="pk_sub">
      <TextAreaField label={tt('pk_names')} rows={6} value={text} onChange={(e) => setText(e.target.value)} />
      <TextField label={tt('pk_teams')} type="number" min={2} max={20} value={k} onChange={(e) => setK(Math.min(20, Math.max(2, Number(e.target.value))))} />
      {bad && <p role="alert">{tt('check')}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={need(() => [tt('pk_result', { x: shuffle(names)[0]! })])}>{tt('pk_one')}</Button>
        <Button onClick={need(() => teams(names, k).map((t, i) => `${tt('pk_team', { n: i + 1 })}: ${t.join(', ')}`))}>{tt('pk_make')}</Button>
        <Button onClick={() => { setBad(false); setOut([tt(Math.random() < 0.5 ? 'pk_heads' : 'pk_tails')]); }}>{tt('pk_coin')}</Button>
        <Button onClick={() => { setBad(false); setOut([tt('pk_result', { x: 1 + Math.floor(Math.random() * 6) })]); }}>{tt('pk_dice')}</Button>
      </div>
      <div aria-live="polite" className="space-y-2">{out.map((l, i) => <p key={i} className="card p-4 font-semibold">{l}</p>)}</div>
    </ToolShell>
  );
}
