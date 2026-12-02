-- Group 2 / performance (audit Pf-01, Pf-02, Pf-03).  Idempotent.  Down: supabase/rollbacks/20261112000000_g2_performance.down.sql
--
-- Pf-01  active_people() was one SECURITY DEFINER call (is_restricted, is_blocked_pair, can_see_on_map, cfg) per live row.
--        Now: the viewer's connection / block sets and the sanction set are computed ONCE per call and anti-joined.
--        Same visibility rules (proved by the differential test in supabase/tests/g2.sql).
-- Pf-02  active_pins(p_since): lean payload + delta (only pins that changed, plus ids that are gone) + snapshot fallback.
--        active_count(): the dashboard number without any rows.
-- Pf-03  index for the per-sender rate-limit query in send_message().

-- ---- presence.changed_at: bumped only when what other people SEE changes (live/ghost/position) -----------------------
alter table public.presence add column if not exists changed_at timestamptz not null default now();

create or replace function private.presence_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.is_live, new.ghost, new.lat, new.lng) is distinct from (old.is_live, old.ghost, old.lat, old.lng) then
    new.changed_at := now();
  end if;
  return new;
end $$;

-- fires after presence_guard (alphabetical), so it compares the values that will actually be stored
drop trigger if exists presence_touch on public.presence;
create trigger presence_touch before update on public.presence
  for each row execute function private.presence_touch();

create index if not exists presence_changed_idx on public.presence (changed_at desc);
-- covering index for the live scan (index-only where the visibility map allows)
create index if not exists presence_live_cover on public.presence (last_seen desc)
  include (user_id, lat, lng, ghost, changed_at) where is_live;

-- ---- Pf-03 ------------------------------------------------------------------------------------------------------------
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);

-- ---- Shared, set-based visibility core --------------------------------------------------------------------------------
-- Every presence row the viewer is allowed to know about, with is_pin = "currently shown on the map".
-- p_since (optional) also returns rows that changed / expired since then, so callers can say what disappeared.
create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win
  ), v as materialized (
    select p_viewer as uid where p_viewer is not null and not private.is_restricted(p_viewer)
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
  )
  select pr.user_id, pr.lat, pr.lng, pr.last_seen, pr.changed_at,
         (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null
          and pr.last_seen > now() - cfg.win) as is_pin
    from v
    cross join cfg
    join public.presence pr on true
    left join public.profile_private pp on pp.user_id = pr.user_id
   where (   (pr.is_live and not pr.ghost and pr.last_seen > now() - cfg.win)
          or (p_since is not null and (pr.changed_at >= p_since
                                        or (pr.is_live and not pr.ghost and pr.last_seen >= p_since - cfg.win))))
     and (pr.user_id = v.uid
          or (    not exists (select 1 from blk where blk.other = pr.user_id)
              and not exists (select 1 from rst where rst.user_id = pr.user_id)
              and (coalesce(pp.visibility, 'everyone') = 'everyone'
                   or exists (select 1 from conn where conn.other = pr.user_id))))
$$;
revoke all on function private.map_rows(uuid, timestamptz) from public, anon, authenticated;

-- ---- Pf-01: same signature and columns as before ----------------------------------------------------------------------
create or replace function public.active_people()
returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz,
  lat double precision, lng double precision, last_seen timestamptz
) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at,
         m.lat, m.lng, m.last_seen
    from private.map_rows(auth.uid()) m
    join public.profiles p on p.id = m.user_id
   where m.is_pin
$$;

-- ---- Pf-02 ------------------------------------------------------------------------------------------------------------
-- (json, not jsonb: the payload is built once and sent as-is, about 25 % cheaper to produce)
-- Lean pins. Details (bio, interests, course, age) are fetched when a card is opened (profiles.get).
-- p_since = the previous as_of. Returns
--   { as_of, snapshot, pins: [changed or all], gone: [ids to remove] }
-- snapshot = true when no/too-old cursor: pins is the full set and the client replaces its state.
-- The cursor is overlapped by 5 s so a transaction that commits late is never missed (upserts are idempotent).
create or replace function public.active_pins(p_since timestamptz default null)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  v_now   timestamptz := now();
  v_win   int := (private.cfg('active_window_seconds') #>> '{}')::int;
  v_snap  boolean;
  v_since timestamptz;
  v_out   json;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  v_snap := p_since is null or p_since < v_now - make_interval(secs => 2 * v_win + 30) or p_since > v_now + interval '1 minute';
  v_since := case when v_snap then null else p_since - interval '5 seconds' end;

  with m as materialized (select * from private.map_rows(auth.uid(), v_since))
  select json_build_object(
    'as_of', v_now,
    'snapshot', v_snap,
    'pins', coalesce((
      select json_agg(json_build_object(
               'id', p.id, 'full_name', p.full_name, 'branch', p.branch, 'year', p.year,
               'avatar_url', p.avatar_url, 'vibes', p.vibes, 'lat', m.lat, 'lng', m.lng))
        from m join public.profiles p on p.id = m.user_id
       where m.is_pin and (v_snap or m.changed_at >= v_since)), '[]'::json),
    'gone', case when v_snap then '[]'::json else coalesce((
      select json_agg(m.user_id) from m where not m.is_pin), '[]'::json) end)
  into v_out;
  return v_out;
end $$;

-- people on the map other than me (dashboard counter) — no rows leave the database
create or replace function public.active_count()
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from private.map_rows(auth.uid()) m where m.is_pin and m.user_id <> auth.uid()
$$;

revoke all on function public.active_people(), public.active_pins(timestamptz), public.active_count() from public, anon;
grant execute on function public.active_people(), public.active_pins(timestamptz), public.active_count() to authenticated;
