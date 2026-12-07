import { useCallback, useState } from 'react';
import { api } from '../lib/api';
import type { GroupUnread } from '../lib/types';
import { useLiveTick } from './useLiveQuery';

/** Groups (circle, event, team-up chats) with messages I have not read. Refreshes every minute while the app is open. */
export function useGroupUnread(): { groups: GroupUnread[]; all: GroupUnread[]; reload: () => void } {
  const [all, setAll] = useState<GroupUnread[]>([]);
  const load = useCallback(async () => { try { setAll(await api.groupChat.unread()); } catch { /* not signed in yet */ } }, []);
  const reload = useLiveTick(load, { poll: { activeMs: 60_000, idleMs: 300_000, idleAfterMs: 120_000 } });
  return { groups: all.filter((g) => g.unread > 0), all, reload };
}
