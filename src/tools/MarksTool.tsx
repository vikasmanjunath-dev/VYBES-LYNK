import { TextField } from '../components/ui/Field';
import { useToolT } from '../hooks/useToolT';
import { GRADES, gradeFor, SCHEME, seeNeeded, type Scheme } from '../lib/tools/marks';
import { Empty, Form, List, newId, Row, ToolShell, useTool } from './kit';

export default function MarksTool() {
  const tt = useToolT();
  const [items, setItems] = useTool<{ id: string; subject: string; cie: number }[]>('marks', []);
  const [s, setS] = useTool<Scheme>('marks-scheme', SCHEME);
  const [total, setTotal] = useTool<number>('marks-lookup', 0);
  const lines = (cie: number) => {
    if (cie < s.ciePass) return tt('mk_cie_low', { n: s.ciePass });
    return GRADES.filter(([, g]) => g !== 'F').map(([min, g]) => {
      const need = seeNeeded(cie, Math.max(min, s.totalPass), s);
      return need === null ? tt('mk_no', { g }) : tt('mk_need', { n: need, g });
    }).join('\n');
  };
  return (
    <ToolShell title="mk_title" sub="mk_sub">
      <p className="card p-4 text-subhead" role="note">{tt('mk_scheme')}</p>
      <details className="card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">{tt('mk_rules')}</summary>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['cieMax', 'ciePass', 'seePass', 'totalPass'] as const).map((k) => <TextField key={k} label={tt(`mk_${k}`)} type="number" value={s[k]} onChange={(e) => setS({ ...s, [k]: Math.min(99, Math.max(0, Number(e.target.value))) })} />)}
        </div>
      </details>
      <Empty when={!items.length} />
      <List>{items.map((m) => <Row key={m.id} title={m.subject} note={`${tt('mk_cie')}: ${m.cie}\n${lines(m.cie)}`} onDel={() => setItems((x) => x.filter((y) => y.id !== m.id))} />)}</List>
      <Form fields={[{ k: 'subject', label: tt('att_subject'), max: 60 }, { k: 'cie', label: tt('mk_cie'), type: 'number' }]} onAdd={(v) => {
        const cie = Number(v.cie);
        if (!v.subject || !v.cie || !(cie >= 0 && cie <= s.cieMax) || items.length >= 200) return false;
        return setItems((x) => [...x, { id: newId(), subject: v.subject!, cie }]);
      }} />
      <TextField label={tt('mk_total')} type="number" min={0} max={100} value={total || ''} onChange={(e) => setTotal(Math.min(100, Math.max(0, Number(e.target.value))))}
        hint={total ? `${tt('mk_lookup')}: ${gradeFor(total)[0]} (${gradeFor(total)[1]})` : undefined} />
    </ToolShell>
  );
}
