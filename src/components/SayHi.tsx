import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocial } from '../context/SocialContext';
import { useAsync } from '../hooks/useAsync';
import { useSessionState } from '../hooks/useSessionState';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { recentConnections } from '../lib/sayHi';
import { ButtonLink } from './ui/Button';

/** "me:person" pairs already seen with messages in this page session. */
const talked = new Set<string>();
export const forgetSayHi = () => talked.clear();
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** WCS needs a connection AND a message: nudge toward a new connection nobody has written to yet. Once per session, one person. */
export function SayHi() {
  const { t } = useT();
  const { userId } = useAuth();
  const { connected, people, unread } = useSocial();
  const [later, setLater] = useSessionState<string[]>(`sayhi:later:${userId ?? ''}`, [], isIds, (v) => v.length === 0);
  const ids = useMemo(() => (userId ? recentConnections(connected, userId) : []), [connected, userId]);
  const wrote = ids.filter((id) => unread[id]).join(',');   // they wrote first: the live unread count says so, no request needed
  // Newest first, one chat at a time, and stop at the first quiet one: usually a single request. A chat seen with messages is never asked again.
  const found = useAsync(async () => {
    for (const id of ids) {
      if (unread[id]) { talked.add(`${userId}:${id}`); continue; }
      if (later.includes(id) || !people[id] || talked.has(`${userId}:${id}`)) continue;
      const quiet = await api.chat.list(id).then((m) => m.length === 0, () => false);
      if (quiet) return id;
      talked.add(`${userId}:${id}`);
    }
    return null;
  }, [ids.join(','), later.join(','), wrote, Object.keys(people).length]);
  const target = found.data ?? null;
  // The last answer is kept while the next one loads, so it is checked against what is true now.
  if (!target || !ids.includes(target) || later.includes(target) || unread[target] || !people[target]) return null;
  const name = people[target].full_name.trim().split(/\s+/)[0] ?? '';
  const title = t('sh.title').replace('{name}', () => name);   // a function, so a name like "$&" is never read as a pattern
  return (
    <section className="card mt-4 p-4" aria-label={title} data-testid="say-hi">
      <p className="text-[0.9375rem] font-semibold">{title}</p>
      <p className="mt-1 text-[0.875rem] text-muted">{t('sh.body')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ButtonLink to={`/chat/${target}`} size="sm">{t('sh.btn')}</ButtonLink>
        <button type="button" className="hit44 inline-flex items-center px-2 text-[0.9375rem] font-semibold text-muted" onClick={() => setLater((l) => [...l, target])}>{t('sg.notNow')}</button>
      </div>
    </section>
  );
}
