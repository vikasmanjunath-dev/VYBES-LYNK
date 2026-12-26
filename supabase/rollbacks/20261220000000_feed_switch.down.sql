-- Removes the feed switch (the feed is then always on).
CREATE OR REPLACE FUNCTION private.feed_view(p_viewer uuid)
 RETURNS TABLE(id uuid, kind text, body text, options text[], mood text, status text, created_at timestamp with time zone, expires_at timestamp with time zone, author_id uuid, is_mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.kind, p.body, p.options, p.mood, p.status, p.created_at, p.expires_at, p.author_id, (p.author_id = p_viewer)
    from public.feed_posts p
   where p_viewer is not null and not private.is_restricted(p_viewer)
     and ((p.author_id = p_viewer and p.status in ('pending', 'active', 'rejected') and p.expires_at > now() - interval '2 days')
          or (p.status = 'active' and p.expires_at > now()
              and (p.kind = 'confession' or (not private.is_restricted(p.author_id) and not private.is_blocked_pair(p_viewer, p.author_id)))))
$function$;

drop trigger if exists feed_gate on public.feed_posts;
drop trigger if exists feed_gate on public.feed_votes;
drop trigger if exists feed_gate on public.feed_hearts;
drop function if exists private.feed_gate();
drop function if exists public.feed_enabled();
drop function if exists private.feed_on();
delete from private.config where key = 'feed_enabled';

CREATE OR REPLACE FUNCTION private.cfg(k text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select value from private.config
   where key = k
     and k = any (array['allowed_email_domains', 'allowed_emails', 'usn_regex', 'campus_bounds', 'request_rate_limit_per_hour',
                        'report_rate_limit_per_hour', 'decline_cooldown_hours', 'active_window_seconds', 'usn_verification',
                        'avatar_url_prefix', 'map_coarse_decimals', 'report_evidence_retention_days', 'search_calls_per_hour',
                        'search_rows_per_hour', 'search_max_offset', 'export_per_hour', 'chat_retention_days',
                        'presence_max_speed_mps', 'presence_min_jump_m', 'presence_unverified_minutes',
                        'circle_max_owned', 'circle_max_joined', 'circle_max_members', 'circle_create_per_day', 'circle_actions_per_hour'])
$function$;
