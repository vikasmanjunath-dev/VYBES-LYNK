-- DOWN for 20261111000100_g1_privacy_storage.sql : restores the init-schema behaviour.
-- WARNING: drops private.storage_purge (queued, unprocessed file deletions are lost).
alter default privileges in schema public grant execute on functions to anon, authenticated;
alter default privileges grant execute on functions to public;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('vl-stale-presence', 'vl-prune-expired');
  end if;
end $$;

drop trigger if exists presence_guard on public.presence;
drop trigger if exists profiles_check_avatar on public.profiles;
drop trigger if exists profiles_queue_old_avatar on public.profiles;
drop trigger if exists auth_users_queue_files on auth.users;
create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then
    raise exception 'consent_required';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  select ghost into v_ghost from public.presence where user_id = me;

  -- Ghost mode: I count as "live" for my own UI, but nothing is stored or shown.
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
create or replace function private.clear_stale_presence()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.presence
     set is_live = false, lat = null, lng = null
   where (is_live or lat is not null)
     and last_seen < now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int);
  get diagnostics n = row_count;
  return n;
end $$;

-- prune_expired as defined by G1-A
create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

drop policy if exists "avatars read own folder" on storage.objects;
create policy "avatars read" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "avatars insert own folder" on storage.objects;
create policy "avatars insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop function if exists public.purge_claim(int);
drop function if exists public.purge_done(bigint[]);
drop function if exists private.queue_old_avatar();
drop function if exists private.queue_account_files();
drop function if exists private.check_avatar_url();
drop function if exists private.presence_guard();
drop table if exists private.storage_purge;
delete from private.config where key = 'avatar_url_prefix';
