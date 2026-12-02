-- =====================================================================
-- VYBES LYNK - G1-B: location retention, avatar hygiene, storage purge (audit 2026-11-10)
-- Findings: P-01, S-02, S-06, S-07 (+ default-deny for future functions).
-- Idempotent. Down script: supabase/rollbacks/20261111000100_g1_privacy_storage.down.sql
-- =====================================================================

-- ---- P-01: coordinates exist only while a person is live, visible and fresh --------
-- Whatever writes presence (RPC, admin action, dashboard), lat/lng are forced to NULL unless is_live and not ghost.
create or replace function private.presence_guard()
returns trigger language plpgsql as $$
begin
  if not new.is_live or new.ghost then
    new.lat := null;
    new.lng := null;
  end if;
  return new;
end $$;
drop trigger if exists presence_guard on public.presence;
create trigger presence_guard before insert or update on public.presence
  for each row execute function private.presence_guard();
-- backfill: anything already stored in a non-live state loses its coordinates
update public.presence set lat = null, lng = null where (not is_live or ghost) and (lat is not null or lng is not null);

create or replace function private.clear_stale_presence()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.presence
     set is_live = false, lat = null, lng = null
   where (is_live or lat is not null or lng is not null)
     and last_seen < now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.clear_stale_presence() from public, anon, authenticated;

-- Housekeeping schedules, only when pg_cron exists (it is NOT enabled by default on Supabase).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-stale-presence', '*/2 * * * *', 'select private.clear_stale_presence()');
    perform cron.schedule('vl-prune-expired',  '17 3 * * *',  'select private.prune_expired()');
  else
    raise notice 'pg_cron is not installed: enable it (Database > Extensions) and re-apply this migration. Until then update_presence clears stale rows opportunistically and reads ignore stale rows.';
  end if;
end $$;

-- update_presence: same behaviour as init plus an opportunistic sweep (2 % of heartbeats) for projects without pg_cron
create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if random() < 0.02 then perform private.clear_stale_presence(); end if;
  if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then
    raise exception 'consent_required';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  select ghost into v_ghost from public.presence where user_id = me;

  if coalesce(v_ghost, false) then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'ok';
  end if;

  if p_lat < (b ->> 'south')::float8 or p_lat > (b ->> 'north')::float8
     or p_lng < (b ->> 'west')::float8 or p_lng > (b ->> 'east')::float8 then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'outside_campus';
  end if;

  update public.presence
     set is_live = true,
         lat = round(p_lat::numeric, 4)::float8,
         lng = round(p_lng::numeric, 4)::float8,
         last_seen = now()
   where user_id = me;
  return 'ok';
end $$;

-- ---- S-02: avatar_url must point into OUR avatars bucket, inside the owner's folder ----
-- The prefix comes from config (owner sets it once per project: see scripts/config-sql.mjs). Unset => only NULL is accepted.
insert into private.config (key, value) values ('avatar_url_prefix', '""'::jsonb) on conflict (key) do nothing;

create or replace function private.check_avatar_url()
returns trigger language plpgsql set search_path = '' as $$
declare
  pfx  text := coalesce(private.cfg('avatar_url_prefix') #>> '{}', '');
  base text;
begin
  if new.avatar_url is null then return new; end if;
  if tg_op = 'UPDATE' and new.avatar_url is not distinct from old.avatar_url then return new; end if;
  base := pfx || new.id::text || '/';
  if pfx = '' or left(new.avatar_url, length(base)) <> base
     or substr(new.avatar_url, length(base) + 1) !~ '^[A-Za-z0-9._-]{1,100}$' then
    raise exception 'invalid_avatar';
  end if;
  return new;
end $$;
drop trigger if exists profiles_check_avatar on public.profiles;
create trigger profiles_check_avatar before insert or update of avatar_url on public.profiles
  for each row execute function private.check_avatar_url();

-- ---- S-06: the bucket stays public (URLs keep working) but nobody can list it through the API ----
drop policy if exists "avatars read" on storage.objects;
drop policy if exists "avatars read own folder" on storage.objects;
create policy "avatars read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars insert own folder" on storage.objects;
create policy "avatars insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
              and not private.is_restricted(auth.uid()));

-- ---- S-07: files are removed from Storage by a queue that cannot be bypassed from the client ----
-- Deleting rows from storage.objects with SQL does NOT delete the file, so we queue paths and an Edge Function
-- (supabase/functions/purge-storage, service role) removes them through the Storage API.
create table if not exists private.storage_purge (
  id           bigserial primary key,
  bucket       text not null default 'avatars',
  path         text not null,
  reason       text not null,
  queued_at    timestamptz not null default now(),
  attempts     int  not null default 0,
  processed_at timestamptz,
  unique (bucket, path)
);
create index if not exists storage_purge_pending_idx on private.storage_purge (id) where processed_at is null;
alter table private.storage_purge enable row level security;
revoke all on private.storage_purge from public, anon, authenticated;

-- a profile's avatar changed or was cleared (user edit, admin remove_photo): queue the OLD file
create or replace function private.queue_old_avatar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p text;
begin
  if old.avatar_url is not null and new.avatar_url is distinct from old.avatar_url then
    p := substring(old.avatar_url from '/object/public/avatars/(.+)$');
    if p is not null and p like old.id::text || '/%' then
      insert into private.storage_purge (path, reason) values (p, 'avatar_replaced') on conflict (bucket, path) do nothing;
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.queue_old_avatar() from public, anon, authenticated;
drop trigger if exists profiles_queue_old_avatar on public.profiles;
create trigger profiles_queue_old_avatar after update of avatar_url on public.profiles
  for each row execute function private.queue_old_avatar();

-- an account is deleted (self-service, dashboard, anything): queue EVERY file in the user's folder
create or replace function private.queue_account_files()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (path, reason)
  select o.name, 'account_deleted' from storage.objects o
   where o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = old.id::text
  on conflict (bucket, path) do nothing;
  return old;
end $$;
revoke execute on function private.queue_account_files() from public, anon, authenticated;
drop trigger if exists auth_users_queue_files on auth.users;
create trigger auth_users_queue_files before delete on auth.users
  for each row execute function private.queue_account_files();

-- worker API (service role only)
create or replace function public.purge_claim(p_limit int default 50)
returns table (id bigint, bucket text, path text) language sql security definer set search_path = '' as $$
  update private.storage_purge q set attempts = q.attempts + 1
   where q.id in (select x.id from private.storage_purge x
                   where x.processed_at is null and x.attempts < 10
                   order by x.id limit least(greatest(coalesce(p_limit, 50), 1), 200) for update skip locked)
  returning q.id, q.bucket, q.path
$$;
create or replace function public.purge_done(p_ids bigint[])
returns integer language sql security definer set search_path = '' as $$
  with u as (update private.storage_purge set processed_at = now() where id = any(p_ids) and processed_at is null returning 1)
  select count(*)::int from u
$$;
revoke execute on function public.purge_claim(int), public.purge_done(bigint[]) from public, anon, authenticated;
grant execute on function public.purge_claim(int), public.purge_done(bigint[]) to service_role;

-- processed rows are dropped after 30 days
create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- Future public functions are NOT callable by API roles unless granted explicitly ----
-- (PostgreSQL grants EXECUTE to PUBLIC on every new function by default; that part is not schema-scoped.)
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
