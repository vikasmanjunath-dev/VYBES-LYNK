-- Verification depth: ID-card photo checks reviewed by moderators + response-time stats. Idempotent.
-- Down: rollbacks/20261203000000_verification_id_photo.down.sql
-- Privacy design: the photo lives in the private `verify-media` bucket (JPEG, 1.5 MB), readable ONLY by its owner and by moderators
-- while the request is pending. It is deleted the moment a moderator decides, or the student cancels, or after 14 days; every time a
-- moderator opens one it is logged. The student is told to cover everything except name, college and photo.

-- ---- schema --------------------------------------------------------------------------------------------------------------------------
alter table private.verification_requests drop constraint if exists verification_requests_method_check;
alter table private.verification_requests add constraint verification_requests_method_check
  check (method in ('no_college_email', 'no_usn', 'other', 'id_card'));
alter table private.verification_requests drop constraint if exists verification_requests_status_check;
alter table private.verification_requests add constraint verification_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'cancelled'));
alter table private.verification_requests add column if not exists id_photo_path text;

create table if not exists private.verification_photo_views (
  id         bigserial primary key,
  request_id uuid not null references private.verification_requests (id) on delete cascade,
  admin_id   uuid not null,
  viewed_at  timestamptz not null default now()
);
alter table private.verification_photo_views enable row level security;
revoke all on private.verification_photo_views from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verify-media', 'verify-media', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- May I read this file? The uploader, or a moderator while the request that holds it is pending.
create or replace function public.verify_media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_path))[1] = auth.uid()::text
      or (private.is_admin(auth.uid())
          and exists (select 1 from private.verification_requests q where q.id_photo_path = p_path and q.status = 'pending'))
$$;
revoke all on function public.verify_media_read(text) from public, anon;
grant execute on function public.verify_media_read(text) to authenticated;

drop policy if exists "verify-media read" on storage.objects;
create policy "verify-media read" on storage.objects for select to authenticated
  using (bucket_id = 'verify-media' and public.verify_media_read(name));
drop policy if exists "verify-media insert" on storage.objects;
create policy "verify-media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'verify-media' and (storage.foldername(name))[1] = (select auth.uid())::text and not private.is_restricted((select auth.uid())));

-- ---- send a request with an ID-card photo ----------------------------------------------------------------------------------------------
create or replace function public.request_verification_id(p_note text, p_path text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := left(trim(coalesce(p_note, '')), 200); v_cur text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_path is null or p_path !~ ('^' || me::text || '/[A-Za-z0-9-]{8,64}\.jpg$') then raise exception 'invalid_request'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'verify-media' and o.name = p_path) then raise exception 'invalid_request'; end if;
  if exists (select 1 from private.verification_requests x where x.id_photo_path = p_path) then raise exception 'invalid_request'; end if;
  select verification into v_cur from public.profiles where id = me;
  if v_cur in ('email', 'moderator') then raise exception 'already_verified'; end if;
  if exists (select 1 from private.verification_requests where user_id = me and status = 'pending') then raise exception 'already_pending'; end if;
  if (select count(*) from private.verification_requests where user_id = me and created_at > now() - interval '7 days') >= 3 then
    raise exception 'rate_limited';
  end if;
  insert into private.verification_requests (user_id, method, note, id_photo_path) values (me, 'id_card', v_note, p_path);
end $$;

-- Take my pending request back (the photo goes with it).
create or replace function public.cancel_verification_request()
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into q from private.verification_requests where user_id = me and status = 'pending' for update;
  if not found then return; end if;
  if q.id_photo_path is not null then
    insert into private.storage_purge (bucket, path, reason) values ('verify-media', q.id_photo_path, 'verification_cancelled') on conflict (bucket, path) do nothing;
  end if;
  update private.verification_requests set status = 'cancelled', decided_at = now(), id_photo_path = null where id = q.id;
end $$;

-- ---- moderators ----------------------------------------------------------------------------------------------------------------------------
-- Opening the photo is logged; the path is returned only for a pending request that has one.
create or replace function public.admin_verification_photo(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into q from private.verification_requests where id = p_id;
  if not found or q.status <> 'pending' or q.id_photo_path is null then raise exception 'not_found'; end if;
  if q.user_id = me then raise exception 'forbidden'; end if;
  insert into private.verification_photo_views (request_id, admin_id) values (q.id, me);
  return q.id_photo_path;
end $$;

create or replace function public.admin_verification_requests(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, full_name text, branch text, year smallint, method text, note text, status text,
               created_at timestamptz, decided_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select q.id, q.user_id, p.full_name, p.branch, p.year, q.method, q.note, q.status, q.created_at, q.decided_at, q.decision_note
    from private.verification_requests q join public.profiles p on p.id = q.user_id
   where q.status <> 'cancelled' and (p_status is null or p_status = 'all' or q.status = p_status)
   order by q.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

-- A decision deletes the photo at once.
create or replace function public.admin_decide_verification(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests; v_note text := nullif(left(trim(coalesce(p_note, '')), 200), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into q from private.verification_requests where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if q.status <> 'pending' then raise exception 'invalid_transition'; end if;
  if q.user_id = me then raise exception 'forbidden'; end if;
  update private.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note, id_photo_path = null
   where id = p_id;
  if q.id_photo_path is not null then
    insert into private.storage_purge (bucket, path, reason) values ('verify-media', q.id_photo_path, 'verification_decided') on conflict (bucket, path) do nothing;
  end if;
  if p_approve then update public.profiles set verification = 'moderator' where id = q.user_id; end if;
end $$;

-- Response-time numbers for moderators (and a plain "usually within N hours" for students, below).
create or replace function public.admin_verification_stats(p_sla_hours int default 24)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_sla int := least(greatest(coalesce(p_sla_hours, 24), 1), 720); r jsonb;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  with d as (
    select q.decided_by, extract(epoch from (q.decided_at - q.created_at)) / 3600.0 as h, q.decided_at
      from private.verification_requests q where q.status in ('approved', 'rejected') and q.decided_at > now() - interval '30 days'),
  pend as (select q.created_at from private.verification_requests q where q.status = 'pending')
  select jsonb_build_object(
    'pending',        (select count(*) from pend),
    'overdue',        (select count(*) from pend where created_at < now() - make_interval(hours => v_sla)),
    'oldest_hours',   (select round((extract(epoch from (now() - min(created_at))) / 3600.0)::numeric, 1) from pend),
    'decided_7d',     (select count(*) from d where decided_at > now() - interval '7 days'),
    'decided_30d',    (select count(*) from d),
    'median_hours',   (select round((percentile_cont(0.5) within group (order by h))::numeric, 1) from d),
    'within_sla_pct', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where h <= v_sla) / count(*)) end from d),
    'moderators',     coalesce((select jsonb_agg(m order by (m ->> 'decided')::int desc) from (
                         select jsonb_build_object('name', coalesce(max(p.full_name), 'Moderator'), 'decided', count(*),
                                                   'median_hours', round((percentile_cont(0.5) within group (order by d.h))::numeric, 1)) as m
                           from d left join public.profiles p on p.id = d.decided_by group by d.decided_by) x), '[]'::jsonb))
    into r;
  return r;
end $$;

-- My own view of my request now also carries "typical_hours" (median of the last 30 days, shown only with at least 5 answers).
create or replace function public.my_verification()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select jsonb_build_object(
    'verification', p.verification,
    'has_usn', p.usn_hash not like 'nousn:%' and p.usn_hash not like 'pending:%',
    'request', (select to_jsonb(x) from (
                  select q.id, q.method, q.status, q.created_at, q.decision_note
                    from private.verification_requests q where q.user_id = me and q.status <> 'cancelled' order by q.created_at desc limit 1) x),
    'typical_hours', (select case when count(*) >= 5 then round((percentile_cont(0.5) within group (order by extract(epoch from (q.decided_at - q.created_at)) / 3600.0))::numeric, 1) end
                        from private.verification_requests q where q.status in ('approved', 'rejected') and q.decided_at > now() - interval '30 days'))
    into r from public.profiles p where p.id = me;
  return r;
end $$;

-- ---- cleanup: accounts, orphans, stale photos ----------------------------------------------------------------------------------------
create or replace function private.queue_account_files()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'account_deleted' from storage.objects o
   where (o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = old.id::text)
      or (o.bucket_id = 'chat-media' and (storage.foldername(o.name))[3] = old.id::text)
      or (o.bucket_id = 'board-media' and (storage.foldername(o.name))[1] = old.id::text)
      or (o.bucket_id = 'verify-media' and (storage.foldername(o.name))[1] = old.id::text)
  on conflict (bucket, path) do nothing;
  return old;
end $$;
revoke execute on function private.queue_account_files() from public, anon, authenticated;

create or replace function private.prune_media()
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'orphan_media' from storage.objects o
   where o.bucket_id = 'chat-media' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from public.messages m where m.image_path = o.name)
     and not exists (select 1 from public.group_messages g where g.image_path = o.name and g.deleted_at is null)
  on conflict (bucket, path) do nothing;
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'orphan_media' from storage.objects o
   where o.bucket_id = 'board-media' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from public.board_posts b where b.image_path = o.name)
  on conflict (bucket, path) do nothing;
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'orphan_media' from storage.objects o
   where o.bucket_id = 'verify-media' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from private.verification_requests q where q.id_photo_path = o.name)
  on conflict (bucket, path) do nothing;
  -- a photo nobody looked at in 14 days is deleted; the request stays but has no photo
  insert into private.storage_purge (bucket, path, reason)
  select 'verify-media', q.id_photo_path, 'verification_stale' from private.verification_requests q
   where q.status = 'pending' and q.id_photo_path is not null and q.created_at < now() - interval '14 days'
  on conflict (bucket, path) do nothing;
  update private.verification_requests set id_photo_path = null where status = 'pending' and id_photo_path is not null and created_at < now() - interval '14 days';
end $$;
revoke all on function private.prune_media() from public, anon, authenticated;

revoke all on function public.request_verification_id(text, text), public.cancel_verification_request(), public.admin_verification_photo(uuid),
  public.admin_verification_stats(int), public.admin_verification_requests(text, int), public.admin_decide_verification(uuid, boolean, text), public.my_verification() from public, anon;
grant execute on function public.request_verification_id(text, text), public.cancel_verification_request(), public.admin_verification_photo(uuid),
  public.admin_verification_stats(int), public.admin_verification_requests(text, int), public.admin_decide_verification(uuid, boolean, text), public.my_verification() to authenticated;
