// Supabase Edge Function (Deno): sends the queued push notifications through Firebase Cloud Messaging. NOT VERIFIED until deployed to a real project.
// Deploy:   supabase functions deploy push --no-verify-jwt
// Secrets:  supabase secrets set PUSH_SECRET=<long random string> FCM_SERVICE_ACCOUNT="$(cat service-account.json)"
//           (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform)
// Schedule: every minute with a POST carrying header  x-push-secret: <PUSH_SECRET>  (Dashboard > Integrations > Cron). See docs/ops/PUSH.md.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@5';
import { deliver, type PushRow } from './core.ts';


async function accessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const key = await importPKCS8(sa.private_key, 'RS256');
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).setIssuer(sa.client_email).setSubject(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('50m').sign(key);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!r.ok) throw new Error(`oauth ${r.status}`);
  return (await r.json()).access_token as string;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_SECRET');
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });
  const sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') ?? '{}');
  if (!sa.client_email || !sa.project_id) return new Response('FCM_SERVICE_ACCOUNT missing', { status: 500 });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data, error } = await sb.rpc('push_claim', { p_limit: 100 });
  if (error) return new Response(error.message, { status: 500 });
  const rows = (data ?? []) as PushRow[];
  if (rows.length === 0) return Response.json({ sent: 0 });
  const bearer = await accessToken(sa);
  const { sent, dead } = await deliver(rows, async (token, row) => {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST', headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title: row.title, body: row.body }, data: { url: row.url } } }),
    });
    return { status: r.status, text: r.ok ? '' : await r.text() };
  });
  const { error: e2 } = await sb.rpc('push_done', { p_ids: rows.map((r) => r.id), p_dead_tokens: dead });
  if (e2) return new Response(e2.message, { status: 500 });
  return Response.json({ sent, dead: dead.length });
});
