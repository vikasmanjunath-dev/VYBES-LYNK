import { Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useToolT } from '../hooks/useToolT';
import { HELPLINES } from '../lib/tools/helplines';
import { ToolShell } from './kit';

export default function HelpTool() {
  const tt = useToolT();
  return (
    <ToolShell title="hl_title" sub="hl_sub">
      <ul className="space-y-2">
        {HELPLINES.map(([n, k]) => <li key={n}><a href={`tel:${n}`} className="card flex min-h-14 items-center gap-3 p-4 font-semibold"><Phone className="h-5 w-5 text-accent" aria-hidden /><span className="flex-1">{tt(k)}</span><span className="text-accent">{tt('hl_call', { n })}</span></a></li>)}
      </ul>
      <ol className="card list-decimal space-y-2 p-4 pl-9">
        {(['safe', 'tell', 'keep', 'report'] as const).map((s) => <li key={s}>{tt(`hl_step_${s}`)}</li>)}
      </ol>
      <Link to="/safety" className="inline-flex min-h-11 items-center font-semibold text-accent">{tt('hl_safety')}</Link>
    </ToolShell>
  );
}
