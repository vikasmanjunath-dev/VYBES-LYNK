import { useLocation } from 'react-router-dom';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { friendlyMessage, toApiError } from '../lib/errors';
import { relationFor, type Relation } from '../lib/requestMachine';
import type { Connection, Profile } from '../lib/types';
import { useAuth } from './AuthContext';
import { deviceNotify } from '../lib/browserNotify';
import { recordActivity } from '../lib/activity';
import { notifyAllowed, quietNow } from '../lib/trust';
import { useToast } from './ToastContext';
import { getLang, translate, type Key } from '../lib/i18n';

// Read at the moment the pop-up is shown, so a language change applies to the next one.
const say = (k: Key, name?: string) => translate(getLang(), k).replace('{name}', () => name ?? '');
import { useLiveTick } from '../hooks/useLiveQuery';

interface SocialState {
  loading: boolean;
  error: string | null;
  connections: Connection[];
  /** Cached profiles of everyone I have a request/connection with. */
  people: Record<string, Profile>;
  incoming: Connection[];
  connected: Connection[];
  connectedIds: Set<string>;
  /** people I have sent a still-pending request to */
  requestedIds: Set<string>;
  /** unread chat messages per sender id */
  unread: Record<string, number>;
  relation: (otherId: string) => Relation;
  reload: () => Promise<void>;
  send: (otherId: string) => Promise<void>;
  respond: (id: string, accept: boolean) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  unconnect: (id: string) => Promise<void>;
}

const Ctx = createContext<SocialState | null>(null);
const SOCIAL_POLL = { activeMs: 30_000, idleMs: 120_000, idleAfterMs: 120_000 } as const;

export function SocialProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const { toast: rawToast } = useToast();
  // Quiet hours (device-local) mute these pop-ups only; the lists, counts and badges below keep updating.
  const toast = useCallback((...a: Parameters<typeof rawToast>) => { if (!(userId && quietNow(userId))) { rawToast(...a); deviceNotify(a[0].title, a[0].body); } }, [rawToast, userId]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  const [unread, setUnread] = useState<Record<string, number>>({});
  const { pathname } = useLocation();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const prevUnread = useRef<Record<string, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const peopleRef = useRef(people);
  peopleRef.current = people;
  const prev = useRef<Map<string, string> | null>(null); // id -> status (null until first load)
  const announced = useRef<Set<string>>(new Set());
  const loadingRef = useRef<Promise<void> | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    if (loadingRef.current) return loadingRef.current;
    const run = (async () => {
      try {
        const rows = await api.connections.list();
        const otherIds = [...new Set(rows.map((c) => (c.requester_id === userId ? c.receiver_id : c.requester_id)))];
        const missing = otherIds.filter((id) => !peopleRef.current[id]);
        let fetched: Profile[] = [];
        if (missing.length) fetched = await api.profiles.getMany(missing);
        const nextPeople = { ...peopleRef.current };
        for (const p of fetched) nextPeople[p.id] = p;
        setPeople(nextPeople);
        setConnections(rows);
        setError(null);

        // In-app notifications: compare with what we saw last time
        if (prev.current) {
          for (const c of rows) {
            const before = prev.current.get(c.id);
            if (c.status === 'pending' && c.receiver_id === userId && !announced.current.has(`${c.id}:${c.updated_at}`)) {
              announced.current.add(`${c.id}:${c.updated_at}`);
              const who = nextPeople[c.requester_id]?.full_name ?? 'Someone';
              recordActivity(userId, { kind: 'request', person_id: c.requester_id, name: who, id: `request:${c.id}:${c.updated_at}` });
              if (notifyAllowed(userId, 'requests')) toast({ title: say('ts.req', who === 'Someone' ? say('ts.someone') : who), body: say('ts.reqB'), tone: 'request' });
            } else if (c.status === 'accepted' && c.requester_id === userId && before === 'pending') {
              const who = nextPeople[c.receiver_id]?.full_name ?? 'Someone';
              recordActivity(userId, { kind: 'accept', person_id: c.receiver_id, name: who, id: `accept:${c.id}` });
              if (notifyAllowed(userId, 'accepts')) toast({ title: say('ts.acc', who === 'Someone' ? say('ts.someone') : who), body: say('ts.accB'), tone: 'success' });
            }
          }
        } else {
          for (const c of rows) if (c.status === 'pending' && c.receiver_id === userId) announced.current.add(`${c.id}:${c.updated_at}`);
        }
        prev.current = new Map(rows.map((c) => [c.id, c.status]));

        const counts = await api.chat.unreadCounts().catch((e) => {
          if (!prevUnread.current) setError(friendlyMessage(e));   // never loaded: "none unread" would be a guess
          return null;
        });
        if (counts) {
          if (prevUnread.current) {
            for (const [sid, n] of Object.entries(counts)) {
              if (n > (prevUnread.current[sid] ?? 0) && pathRef.current !== `/chat/${sid}`) {
                recordActivity(userId, { kind: 'message', person_id: sid, name: nextPeople[sid]?.full_name ?? 'Someone' });
                if (notifyAllowed(userId, 'messages')) toast({ title: say('ts.msg', nextPeople[sid]?.full_name ?? say('ts.someone')), body: say('ts.msgB'), tone: 'request' });
              }
            }
          }
          prevUnread.current = counts;
          setUnread(counts);
        }
      } catch (e) {
        setError(friendlyMessage(e));
      } finally {
        setLoading(false);
        loadingRef.current = null;
      }
    })();
    loadingRef.current = run;
    return run;
  }, [userId, toast]);

  useEffect(() => {
    if (!userId) return;
    prev.current = null;
    prevUnread.current = null;
    announced.current = new Set();
    setLoading(true);
  }, [userId]);
  useLiveTick(load, { enabled: !!userId, key: userId, signals: [api.connections.subscribe, api.chat.subscribe], poll: SOCIAL_POLL });

  // A load already running may have read the lists before the change: let it finish, then read them again.
  const refresh = useCallback(async () => {
    await loadingRef.current;
    await load();
  }, [load]);

  const wrap = useCallback(async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      const code = toApiError(e).code;
      if (code === 'invalid_transition' || code === 'not_found' || code === 'incoming_pending' || code === 'already_pending' || code === 'already_connected') await refresh();
      throw e;
    }
    await refresh();
  }, [refresh]);

  const value = useMemo<SocialState>(() => {
    const me = userId ?? '';
    const incoming = connections.filter((c) => c.status === 'pending' && c.receiver_id === me);
    const connected = connections.filter((c) => c.status === 'accepted');
    return {
      loading, error, connections, people, incoming, connected, unread,
      connectedIds: new Set(connected.map((c) => (c.requester_id === me ? c.receiver_id : c.requester_id))),
      requestedIds: new Set(connections.filter((c) => c.status === 'pending' && c.requester_id === me).map((c) => c.receiver_id)),
      relation: (otherId) => relationFor(me, otherId, connections),
      reload: refresh,
      send: (id) => wrap(() => api.connections.send(id)),
      respond: (id, accept) => wrap(() => api.connections.respond(id, accept)),
      cancel: (id) => wrap(() => api.connections.cancel(id)),
      unconnect: (id) => wrap(() => api.connections.unconnect(id)),
    };
  }, [userId, connections, people, unread, loading, error, refresh, wrap]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSocial(): SocialState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSocial must be used inside <SocialProvider>');
  return c;
}
