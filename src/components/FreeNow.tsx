import { Coffee } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAsync } from '../hooks/useAsync';
import { isString } from '../hooks/useSessionState';
import { useT } from '../hooks/useT';
import { api } from '../lib/api';
import { campusHours, freeUntil, MAX_ASKED } from '../lib/freeNow';
import { readSession, writeSession } from '../lib/sessionState';
import { fmtMin } from '../lib/timetable';
import type { FreeWindow } from '../lib/types';
import { Avatar } from './ui/Avatar';
import { ButtonLink } from './ui/Button';

/** The answer is asked again this often, so someone who stops sharing drops off an open screen. */
const REFRESH_MS = 15 * 60_000;

/** The current time, moving while the screen stays open (and on return to a backgrounded app). */
function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

export interface FreePerson { id: string; name: string; avatar?: string | null }

/** Connections who have no class at this moment, from timetables they chose to share. Hidden when there is nobody. */
export function FreeNow({ people }: { people: FreePerson[] }) {
  const { t } = useT();
  const ids = people.slice(0, MAX_ASKED).map((p) => p.id).join();
  const now = useClock();
  const slot = campusHours(now) ? Math.floor(now.getTime() / REFRESH_MS) : -1;
  const q = useAsync(async () => {
    const found: Record<string, FreeWindow[]> = {};
    if (!ids || slot < 0 || (await api.timetable.get()).slots.length === 0) return found;
    // "unavailable" means they do not share or have no timetable: simply not listed.
    await Promise.all(ids.split(',').map(async (id) => { try { found[id] = await api.timetable.overlap(id); } catch { /* not shared */ } }));
    return found;
  }, [ids, slot]);
  const free = people.flatMap((p) => { const until = freeUntil(q.data?.[p.id] ?? [], now); return until === null ? [] : [{ ...p, until }]; }).slice(0, 3);
  if (free.length === 0) return null;
  const opener = (id: string, until: number) => {
    const key = `draft:chat:${id}`;
    const draft = readSession(key, '', isString), mine = `auto:${key}`;
    // replace an empty draft or our own untouched opener; never something the student typed
    if (draft && draft !== readSession(mine, '', isString)) return;
    const text = t('fn.draft').replace('{time}', fmtMin(until));
    writeSession(key, text, (v) => v === '');
    writeSession(mine, text, (v) => v === '');
  };
  return (
    <section aria-labelledby="free-now" className="mt-4 rounded-2xl bg-[rgb(var(--fill)/var(--fill-a))] p-3" data-testid="free-now">
      <h2 id="free-now" className="flex items-center gap-2 text-sm font-bold"><Coffee className="h-4 w-4 text-accent" aria-hidden />{t('fn.title')}</h2>
      <ul className="mt-2 space-y-2">
        {free.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <Avatar name={p.name} id={p.id} url={p.avatar} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="block text-[0.8125rem] text-muted">{t('fn.until').replace('{time}', fmtMin(p.until))}</span>
            </span>
            <ButtonLink to={`/chat/${p.id}`} size="sm" variant="secondary" aria-label={t('fn.sayAria').replace('{name}', () => p.name)} onClick={() => opener(p.id, p.until)}>{t('fn.say')}</ButtonLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
