import { lazy, Suspense } from 'react';
import { useAuth } from '../context/AuthContext';
import { dueNow } from '../lib/tools/dues';

const DueCard = lazy(() => import('./DueCard'));

/** Dashboard card: renders nothing, and loads no tool words, when nothing is due. */
export function DueToday() {
  const uid = useAuth().userId;
  const items = uid ? dueNow(uid) : [];
  return items.length ? <Suspense fallback={null}><DueCard items={items} /></Suspense> : null;
}
