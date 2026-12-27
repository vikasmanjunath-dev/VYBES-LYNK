import { Link } from 'react-router-dom';
import { useToolT } from '../hooks/useToolT';
import { dueLabel } from '../lib/tools/dates';
import type { dueNow } from '../lib/tools/dues';

export default function DueCard({ items }: { items: ReturnType<typeof dueNow> }) {
  const tt = useToolT();
  return (
    <section aria-labelledby="due-card" className="card mt-3 p-4">
      <h2 id="due-card" className="font-semibold">{tt('du_card')}</h2>
      <ul>{items.slice(0, 5).map((x) => { const d = dueLabel(x.date); return <li key={x.id}><Link to={x.to} className="flex min-h-11 items-center justify-between gap-2"><span>{x.title}</span><span className="text-[0.8125rem] text-muted">{tt(d.key, { n: d.n })}</span></Link></li>; })}</ul>
    </section>
  );
}
