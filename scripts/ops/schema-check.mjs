// Warns before a deploy when the live database does not yet have what this app calls (deploying before migrating, F1).
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public values). Never blocks and never prints them.
import { fileURLToPath } from 'node:url';

/** The newest RPC the app calls. Update it when a later migration adds one. */
export const NEWEST_RPC = 'feed_enabled';

/** 'missing' only when the API says the function does not exist; a permission error means it is there. */
export async function checkSchema(url, key, fetcher = fetch) {
  try {
    const res = await fetcher(`${url.replace(/\/$/, '')}/rest/v1/rpc/${NEWEST_RPC}`, {
      method: 'POST', headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: '{}',
    });
    if (res.status === 404 && (await res.json()).code === 'PGRST202') return 'missing';
    return res.ok || res.status === 401 || res.status === 403 ? 'present' : 'unknown';
  } catch {
    return 'unknown';
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
  const state = url && key ? await checkSchema(url, key) : 'unknown';
  console.log(state === 'present' ? 'schema check: the live database has the newest function'
    : state === 'missing' ? 'WARNING: the live database looks older than this app. Apply the migrations first (RUNBOOK section 8).'
      : 'schema check: could not tell (not a failure)');
}
