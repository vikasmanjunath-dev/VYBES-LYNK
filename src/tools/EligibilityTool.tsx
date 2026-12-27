import { TextField } from '../components/ui/Field';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToolT } from '../hooks/useToolT';
import { check, type Mine, type Rule } from '../lib/tools/eligible';
import { cgpa } from '../lib/tools/gpa';
import { loadTool } from '../lib/tools/store';
import type { GpaData } from './GpaTool';
import { Tick, ToolShell } from './kit';

export default function EligibilityTool() {
  const tt = useToolT();
  const uid = useAuth().userId ?? 'anon';
  const [me, setMe] = useState<Mine>(() => ({ cgpa: String(cgpa(loadTool<GpaData>(uid, 'gpa', { courses: [], sems: [], target: 0 }).sems) ?? ''), tenth: '', twelfth: '', backlogs: '0', history: false }));
  const [rule, setRule] = useState<Rule>({ minCgpa: '', minTenth: '', minTwelfth: '', maxBacklogs: '', allowHistory: true });
  const fails = check(me, rule);
  const field = <T,>(obj: T, put: (v: T) => void, k: keyof T, label: string) => <TextField label={label} type="number" value={obj[k] as string} onChange={(e) => put({ ...obj, [k]: e.target.value })} />;
  return (
    <ToolShell title="el_title" sub="el_sub">
      <fieldset className="card grid gap-3 p-4 sm:grid-cols-2"><legend className="font-semibold">{tt('el_mine')}</legend>
        {field(me, setMe, 'cgpa', tt('el_cgpa'))}{field(me, setMe, 'tenth', tt('el_tenth'))}{field(me, setMe, 'twelfth', tt('el_twelfth'))}{field(me, setMe, 'backlogs', tt('el_backlogs'))}
        <Tick label={tt('el_history')} checked={me.history} onChange={() => setMe({ ...me, history: !me.history })} />
      </fieldset>
      <fieldset className="card grid gap-3 p-4 sm:grid-cols-2"><legend className="font-semibold">{tt('el_rule')}</legend>
        {field(rule, setRule, 'minCgpa', tt('el_min', { x: tt('el_cgpa') }))}{field(rule, setRule, 'minTenth', tt('el_min', { x: tt('el_tenth') }))}{field(rule, setRule, 'minTwelfth', tt('el_min', { x: tt('el_twelfth') }))}{field(rule, setRule, 'maxBacklogs', tt('el_max'))}
        <Tick label={tt('el_allow')} checked={rule.allowHistory} onChange={() => setRule({ ...rule, allowHistory: !rule.allowHistory })} />
      </fieldset>
      <p role="status" className="card p-4 font-semibold">{fails.length ? `${tt('el_fail')}: ${fails.map((f) => tt(`el_${f}`)).join(', ')}` : tt('el_ok')}</p>
      <p className="px-1 text-footnote text-muted">{tt('el_note')}</p>
    </ToolShell>
  );
}
