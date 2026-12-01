/** After a deploy, a tab opened earlier asks for page files that no longer exist. One reload fetches the new app. */
const KEY = 'vl-chunk-reload';
const GAP_MS = 60_000;

export const isChunkError = (e: unknown): boolean =>
  /dynamically imported module|importing a module script failed|chunkloaderror|loading (css )?chunk|unable to preload/i.test(e instanceof Error ? `${e.name} ${e.message}` : String(e));

/** True at most once a minute, and never offline (a reload without a connection would leave a blank browser page). */
export function claimReload(now = Date.now(), online = navigator.onLine): boolean {
  if (!online) return false;
  try {
    if (now - Number(sessionStorage.getItem(KEY) ?? 0) < GAP_MS) return false;
    sessionStorage.setItem(KEY, String(now));
    return true;
  } catch { return false; } // no storage, no way to stop a loop
}
