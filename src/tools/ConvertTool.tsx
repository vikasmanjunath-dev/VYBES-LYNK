import { useState } from 'react';
import { SelectField, TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { convert, UNITS, type Kind } from '../lib/tools/convert';
import { ToolShell } from './kit';

const KINDS: Kind[] = ['length', 'mass', 'temp', 'data', 'base'];

export default function ConvertTool() {
  const tt = useToolT();
  const [kind, setKind] = useState<Kind>('length');
  const [pair, setPair] = useState<[string, string]>(['m', 'km']);
  const [value, setValue] = useState('');
  const units = Object.keys(UNITS[kind]).sort((a, b) => (kind === 'base' ? Number(a) - Number(b) : 0));
  const out = convert(kind, value, pair[0], pair[1]);
  const pick = (label: string, i: 0 | 1) => <SelectField label={label} value={pair[i]} onChange={(e) => setPair(i ? [pair[0], e.target.value] : [e.target.value, pair[1]])}>{units.map((u) => <option key={u} value={u}>{u}</option>)}</SelectField>;
  return (
    <ToolShell title="cv_title" sub="cv_sub">
      <SelectField label={tt('du_kind')} value={kind} onChange={(e) => { const k = e.target.value as Kind; const u = Object.keys(UNITS[k]); setKind(k); setPair([u[0]!, u[1]!]); }}>{KINDS.map((k) => <option key={k} value={k}>{tt(`cv_${k}`)}</option>)}</SelectField>
      <div className="grid grid-cols-2 gap-3">{pick(tt('cv_from'), 0)}{pick(tt('cv_to'), 1)}</div>
      <TextField label={tt('cv_value')} value={value} maxLength={64} onChange={(e) => setValue(e.target.value)} />
      <p role="status" className="card break-all p-4 text-title2">{out ?? ''}</p>
      {value.trim() && out === null && <p role="alert">{tt('cv_bad')}</p>}
    </ToolShell>
  );
}
