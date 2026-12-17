import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useAsync } from '../hooks/useAsync';
import { useSessionState } from '../hooks/useSessionState';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { recentConnections } from '../lib/sayHi';
import { Button } from './ui/Button';

const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** WCS needs a connection AND a message: nudge toward a new connection nobody has written to yet. Once per session, one person. */
export function SayHi() {
  const { t } = useT();
  const { userId } = useAuth();
  const { connected, people } = useSocial();
  const [later, setLater] = useSessionState<string[]>(`sayhi:later:${userId ?? ''}`, [], isIds, (v) => v.length === 0);
  const ids = useMemo(() => (userId ? recentConnections(connected, userId) : []), [connected, userId]);
  const silent = useAsync(async () => {
    const checks = await Promise.all(ids.map(async (id) => ({ id, quiet: (await api.chat.list(id).then((m) => m.length === 0, () => false)) })));
    return checks.filter((c) => c.quiet).map((c) => c.id);
  }, [ids.join(',')]);
  const target = (silent.data ?? []).find((id) => !later.includes(id) && people[id]);
  if (!target) return null;
  const name = people[target]!.full_name.split(' ')[0] ?? '';
  return (
    <section className="card mt-4 p-4" aria-label={t('sh.title').replace('{name}', name)} data-testid="say-hi">
      <p className="text-[0.9375rem] font-semibold">{t('sh.title').replace('{name}', name)}</p>
      <p className="mt-1 text-[0.875rem] text-muted">{t('sh.body')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link to={`/chat/${target}`} className="inline-flex min-h-11 items-center"><Button size="sm">{t('sh.btn')}</Button></Link>
        <button type="button" className="hit44 inline-flex items-center px-2 text-[0.9375rem] font-semibold text-muted" onClick={() => setLater((l) => [...l, target])}>{t('sg.notNow')}</button>
      </div>
    </section>
  );
}
