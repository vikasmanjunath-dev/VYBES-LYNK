import { useCallback, useState } from 'react';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { GroupUnread } from '../lib/types';
import { useLiveTick } from './useLiveQuery';

/** Groups (circle, event, team-up chats) with messages I have not read. Refreshes every minute while the app is open. */
export function useGroupUnread(): { groups: GroupUnread[]; all: GroupUnread[]; reload: () => void; loading: boolean; error: string | null } {
  const [all, setAll] = useState<GroupUnread[]>([]);
  const [state, setState] = useState<{ loading: boolean; error: string | null }>({ loading: true, error: null });
  // A failure keeps the last known list but is reported: "nothing unread" may only be said after an answer.
  const load = useCallback(async () => {
    try { setAll(await api.groupChat.unread()); setState({ loading: false, error: null }); }
    catch (e) { setState({ loading: false, error: friendlyMessage(e) }); }
  }, []);
  const reload = useLiveTick(load, { poll: { activeMs: 60_000, idleMs: 300_000, idleAfterMs: 120_000 } });
  return { groups: all.filter((g) => g.unread > 0), all, reload, ...state };
}
