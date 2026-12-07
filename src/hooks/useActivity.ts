import { useEffect, useState } from 'react';
import { loadActivity, loadSeen, onActivityChange, unseenCount, type ActivityItem } from '../lib/activity';

interface State { items: ActivityItem[]; unseen: number }
const EMPTY: State = { items: [], unseen: 0 };
const read = (u: string | null | undefined): State => {
  if (!u) return EMPTY;
  const items = loadActivity(u);
  return { items, unseen: unseenCount(items, loadSeen(u)) };
};

/** The device's activity log for this person, newest first, plus how many entries are newer than the last visit to the Activity page. */
export function useActivity(userId: string | null | undefined): State {
  const [state, setState] = useState(() => read(userId));
  useEffect(() => { setState(read(userId)); return onActivityChange(() => setState(read(userId))); }, [userId]);
  return state;
}
