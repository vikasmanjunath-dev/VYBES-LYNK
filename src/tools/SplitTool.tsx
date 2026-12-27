import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { useToast } from '../context/ToastContext';
import { useToolT } from '../hooks/useToolT';
import { shareOrCopy } from '../lib/share';
import { inr, toPaise } from '../lib/tools/money';
import { splitWeighted } from '../lib/tools/split';
import { ToolShell } from './kit';

export default function SplitTool() {
  const tt = useToolT();
  const { toast } = useToast();
  const [total, setTotal] = useState('');
  const [n, setN] = useState('2');
  const [who, setWho] = useState<{ name?: string; share?: string }[]>([]);
  const count = Math.floor(Number(n));
  const paise = toPaise(total);
  const people = count >= 2 && count <= 30 ? Array.from({ length: count }, (_, i) => who[i] ?? {}) : [];
  const parts = paise ? splitWeighted(paise, people.map((p) => Math.max(0, Number(p.share ?? 1) || 0))) : [];
  const edit = (i: number, patch: { name?: string; share?: string }) => setWho(people.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const lines = parts.map((x, i) => `${people[i]!.name || `${tt('sp_name')} ${i + 1}`}: ${inr(x)}`);
  const copy = async () => { const text = lines.join('\n'); if ((await shareOrCopy({ text }, text)) === 'copied') toast({ title: tt('copied'), tone: 'success' }); };
  return (
    <ToolShell title="sp_title" sub="sp_sub">
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <TextField label={tt('sp_total')} type="number" value={total} onChange={(e) => setTotal(e.target.value)} />
        <TextField label={tt('sp_people')} type="number" min={2} max={30} value={n} onChange={(e) => setN(e.target.value)} />
      </div>
      {!people.length && <p role="alert">{tt('check')}</p>}
      {people.map((p, i) => (
        <div key={i} className="card flex items-end gap-2 p-3">
          <TextField className="flex-1" label={`${tt('sp_name')} ${i + 1}`} maxLength={40} value={p.name ?? ''} onChange={(e) => edit(i, { name: e.target.value })} />
          <TextField className="w-20" label={tt('sp_share')} type="number" min={0} value={p.share ?? '1'} onChange={(e) => edit(i, { share: e.target.value })} />
          <p className="pb-3 font-semibold">{parts[i] !== undefined && `${tt('sp_each')}: ${inr(parts[i]!)}`}</p>
        </div>
      ))}
      <Button variant="primary" disabled={!lines.length} onClick={() => void copy()}>{tt('sp_copy')}</Button>
    </ToolShell>
  );
}
