import { api } from '../lib/api';
import { useAsync } from './useAsync';

/** Null while unknown, so nothing flashes in and then disappears. */
export function useFeedEnabled(): boolean | null {
  return useAsync(() => api.feed.enabled(), []).data;
}
