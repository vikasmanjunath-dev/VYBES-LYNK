import { useToolT } from '../hooks/useToolT';
import { inr } from '../lib/tools/money';
import { report } from '../lib/tools/report';
import { Empty, List, Row, Stat, ToolShell, useTool } from './kit';

export default function ReportTool() {
  const tt = useToolT();
  const [attendance] = useTool('attendance', { min: 85, subjects: [] });
  const [budget] = useTool('budget', { limit: 0, spends: [] });
  const [focus] = useTool('focus', { startedAt: null, len: 25 as const, log: {} });
  const [due] = useTool('due', []);
  const r = report({ attendance, budget, focus, due });
  return (
    <ToolShell title="rp_title" sub="rp_sub">
      <Empty when={!r.attendance.length && !r.spent && !r.focus && !r.done} />
      {r.attendance.length > 0 && <><h2 className="text-title3">{tt('rp_att')}</h2><List>{r.attendance.map(([n, p]) => <Row key={n} title={n} note={`${p}%`} />)}</List></>}
      {r.spent > 0 && <Stat>{tt('rp_spend')}: {inr(r.spent)}</Stat>}
      {r.focus > 0 && <Stat>{tt('rp_focus')}: {r.focus}</Stat>}
      {r.done > 0 && <Stat>{tt('rp_done')}: {r.done}</Stat>}
    </ToolShell>
  );
}
