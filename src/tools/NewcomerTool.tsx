import { Link } from 'react-router-dom';
import { useToolT } from '../hooks/useToolT';
import { Stat, Tick, ToolShell, useTool } from './kit';

const STEPS = [['profile', '/profile'], ['quiz', '/profile'], ['find', '/find'], ['circle', '/circles'], ['event', '/events'], ['timetable', '/study'], ['safety', '/safety'], ['help', '/tools/help']] as const;

export default function NewcomerTool() {
  const tt = useToolT();
  const [done, set] = useTool<string[]>('newcomer', []);
  return (
    <ToolShell title="nc_title" sub="nc_sub">
      <Stat>{tt('nc_done', { n: STEPS.filter(([id]) => done.includes(id)).length, m: STEPS.length })}</Stat>
      <ul className="space-y-2">
        {STEPS.map(([id, to]) => (
          <li key={id} className="card flex items-center justify-between gap-2 p-3">
            <Tick label={tt(`nc_${id}`)} checked={done.includes(id)} onChange={() => set(done.includes(id) ? done.filter((x) => x !== id) : [...done, id])} />
            <Link to={to} aria-label={`${tt('nc_open')}: ${tt(`nc_${id}`)}`} className="hit44 inline-flex min-h-11 items-center font-semibold text-accent">{tt('nc_open')}</Link>
          </li>
        ))}
      </ul>
    </ToolShell>
  );
}
