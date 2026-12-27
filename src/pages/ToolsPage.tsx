import { Pin } from 'lucide-react';
import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Page, Section } from '../components/layout/Page';
import { Spinner } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { useT } from '../hooks/useT';
import { useToolData } from '../hooks/useToolData';
import { useToolT } from '../hooks/useToolT';
import { GROUPS, sortTools, TOOL_LIST, type Tool } from '../lib/tools/registry';

const cache = new Map<string, ReturnType<typeof lazy>>();
const screenFor = (t: Tool) => cache.get(t.id) ?? cache.set(t.id, lazy(t.load)).get(t.id)!;

function Hub() {
  const tt = useToolT();
  const { lang } = useT();
  const [q, setQ] = useState('');
  const [pins, setPins] = useToolData<string[]>('pins', []);
  const list = sortTools(pins, q, lang);
  const item = (t: Tool) => {
    const on = pins.includes(t.id);
    return (
      <li key={t.id} className="card flex items-center gap-2 p-3">
        <Link to={`/tools/${t.id}`} className="min-h-11 min-w-0 flex-1"><span className="block font-semibold">{tt(t.title)}</span><span className="block text-[0.8125rem] text-muted">{tt(t.sub)}</span></Link>
        <button type="button" aria-pressed={on} aria-label={`${tt(on ? 'hub_unpin' : 'hub_pin')}: ${tt(t.title)}`} onClick={() => setPins(on ? pins.filter((p) => p !== t.id) : [...pins, t.id])}
          className="hit44 grid h-11 w-11 place-items-center rounded-full text-accent"><Pin className="h-4 w-4" fill={on ? 'currentColor' : 'none'} aria-hidden /></button>
      </li>
    );
  };
  const pinned = list.filter((t) => pins.includes(t.id));
  return (
    <Page title={tt('hub_title')} subtitle={tt('hub_local')}>
      <TextField label={tt('hub_search')} type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      {!list.length && <p className="mt-4 text-muted">{tt('hub_none')}</p>}
      {pinned.length > 0 && <ul className="mt-4 grid gap-2 sm:grid-cols-2">{pinned.map(item)}</ul>}
      {GROUPS.map((g) => {
        const xs = list.filter((t) => t.group === g && !pins.includes(t.id));
        return xs.length ? <Section key={g} title={tt(`grp_${g}`)} id={`grp-${g}`}><ul className="grid gap-2 sm:grid-cols-2">{xs.map(item)}</ul></Section> : null;
      })}
    </Page>
  );
}

export default function ToolsPage({ notFound }: { notFound: ReactNode }) {
  const { tool } = useParams();
  if (!tool) return <Hub />;
  const t = TOOL_LIST.find((x) => x.id === tool);
  if (!t) return <>{notFound}</>;
  const Screen = screenFor(t);
  return <Suspense fallback={<Spinner />}><Screen key={t.id} /></Suspense>;
}
