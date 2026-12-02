// Supabase Edge Function (Deno): removes files queued in private.storage_purge. NOT VERIFIED until deployed to a real project.
// Deploy:  supabase functions deploy purge-storage --no-verify-jwt
// Secrets: supabase secrets set PURGE_SECRET=<long random string>   (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform)
// Schedule: every 10 minutes with a POST carrying header  x-purge-secret: <PURGE_SECRET>  (Dashboard > Integrations > Cron, or pg_cron + pg_net).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { runPurge } from './core.ts';

Deno.serve(async (req) => {
  const secret = Deno.env.get('PURGE_SECRET');
  if (!secret || req.headers.get('x-purge-secret') !== secret) return new Response('forbidden', { status: 403 });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const result = await runPurge({
    async claim(limit) {
      const { data, error } = await sb.rpc('purge_claim', { p_limit: limit });
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: number; bucket: string; path: string }[];
    },
    async remove(bucket, paths) {
      const { error } = await sb.storage.from(bucket).remove(paths);
      return { error };
    },
    async done(ids) {
      const { error } = await sb.rpc('purge_done', { p_ids: ids });
      if (error) throw new Error(error.message);
    },
  });
  return Response.json(result);
});
