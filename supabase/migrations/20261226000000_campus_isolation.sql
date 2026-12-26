-- P1 privacy (D-109): two listings ignored the campus boundary that private.is_blocked_pair() enforces everywhere else.
--   * private.map_rows() read public.blocks directly, so a student who chose "everyone" was on every campus's map and people list.
--   * private.feed_view() skips the pair check for confessions (anonymity), which also skipped the campus check.
-- Down: rollbacks/20261226000000_campus_isolation.down.sql
create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win,
           (private.cfg('map_coarse_decimals') #>> '{}')::int as dec
  ), v as materialized (
    select p_viewer as uid, p.campus_id from public.profiles p where p.id = p_viewer and p_viewer is not null and not private.is_restricted(p_viewer)
  ), conn as materialized (
    select c.receiver_id as other from public.connections c, v where c.status = 'accepted' and c.requester_id = v.uid
    union
    select c.requester_id from public.connections c, v where c.status = 'accepted' and c.receiver_id = v.uid
  ), blk as materialized (
    select b.blocked_id as other from public.blocks b, v where b.blocker_id = v.uid
    union
    select b.blocker_id from public.blocks b, v where b.blocked_id = v.uid
  ), rst as materialized (
    select s.user_id from private.sanctions s
     where s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))
  ), vis as materialized (
    select pr.*, (pr.user_id = v.uid or exists (select 1 from conn where conn.other = pr.user_id)) as exact,
           (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null and pr.last_seen > now() - cfg.win) as pin
      from v
      cross join cfg
      join public.presence pr on true
      join public.profiles who on who.id = pr.user_id and who.campus_id = v.campus_id
      left join public.profile_private pp on pp.user_id = pr.user_id
     where (   (pr.is_live and not pr.ghost and pr.last_seen > now() - cfg.win)
            or (p_since is not null and (pr.changed_at >= p_since
                                          or (pr.is_live and not pr.ghost and pr.last_seen >= p_since - cfg.win))))
       and (pr.user_id = v.uid
            or (    not exists (select 1 from blk where blk.other = pr.user_id)
                and not exists (select 1 from rst where rst.user_id = pr.user_id)
                and (   exists (select 1 from conn where conn.other = pr.user_id)
                     or (coalesce(pp.visibility, 'connections') = 'everyone'
                         and coalesce(pr.unverified_until, '-infinity') <= now()))))
  )
  select vis.user_id,
         case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end,
         case when vis.exact or vis.lng is null then vis.lng else round(vis.lng::numeric, cfg.dec)::float8 end,
         case when vis.exact then vis.last_seen else date_trunc('minute', vis.last_seen) end,
         vis.changed_at, vis.pin
    from vis cross join cfg
$$;

CREATE OR REPLACE FUNCTION private.feed_view(p_viewer uuid)
 RETURNS TABLE(id uuid, kind text, body text, options text[], mood text, status text, created_at timestamp with time zone, expires_at timestamp with time zone, author_id uuid, is_mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.kind, p.body, p.options, p.mood, p.status, p.created_at, p.expires_at, p.author_id, (p.author_id = p_viewer)
    from public.feed_posts p
   where private.feed_on() and p_viewer is not null and not private.is_restricted(p_viewer)
     and ((p.author_id = p_viewer and p.status in ('pending', 'active', 'rejected') and p.expires_at > now() - interval '2 days')
          or (p.status = 'active' and p.expires_at > now()
              and ((p.kind = 'confession' and private.same_campus(p_viewer, p.author_id))
                   or (p.kind <> 'confession' and not private.is_restricted(p.author_id) and not private.is_blocked_pair(p_viewer, p.author_id)))))
$function$;

revoke all on function private.map_rows(uuid, timestamptz), private.feed_view(uuid) from public, anon, authenticated;
