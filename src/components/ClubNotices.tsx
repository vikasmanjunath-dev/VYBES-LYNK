import { Megaphone, Pin } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { recordOnce } from '../lib/activity';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';

/** Dashboard card: the latest notices from the official clubs I am in. Hidden when there are none. */
export function ClubNotices() {
  const { t } = useT();
  const q = useLiveQuery(() => api.clubs.noticeFeed(), [], { poll: { activeMs: 120_000, idleMs: 600_000, idleAfterMs: 120_000 } });
  const { userId } = useAuth();
  useEffect(() => {
    if (userId && q.data) recordOnce(userId, q.data.map((n) => ({ id: `notice:${n.id}`, kind: 'notice' as const, person_id: n.circle_id, name: n.circle_name })));
  }, [userId, q.data]);
  const items = q.data ?? [];
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="notices-heading" className="card mt-4 space-y-2 p-4" data-testid="club-notices">
      <h2 id="notices-heading" className="flex items-center gap-2 text-[1.0625rem] font-semibold"><Megaphone className="h-5 w-5 text-accent" aria-hidden />{t('dash.notices')}</h2>
      <ul className="divide-y divide-line">
        {items.slice(0, 3).map((n) => (
          <li key={n.id}>
            <Link to={`/circles/${n.circle_id}`} className="block min-h-[44px] py-2">
              <span className="flex items-center gap-1 text-[0.8125rem] font-semibold text-accent">{n.pinned && <Pin className="h-3.5 w-3.5" aria-hidden />}{n.circle_name}</span>
              <span className="line-clamp-2 text-[0.9375rem]">{n.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
