-- DOWN for 20261203000000_verification_id_photo.sql
drop policy if exists "verify-media read" on storage.objects;
drop policy if exists "verify-media insert" on storage.objects;
drop function if exists public.request_verification_id(text, text), public.cancel_verification_request(), public.admin_verification_photo(uuid), public.admin_verification_stats(int), public.verify_media_read(text);
-- files in the bucket must be removed through the Storage API/dashboard before the bucket can be deleted
drop table if exists private.verification_photo_views;
update private.verification_requests set status = 'rejected' where status = 'cancelled';
update private.verification_requests set method = 'other' where method = 'id_card';
alter table private.verification_requests drop column if exists id_photo_path;
alter table private.verification_requests drop constraint if exists verification_requests_method_check;
alter table private.verification_requests add constraint verification_requests_method_check check (method in ('no_college_email', 'no_usn', 'other'));
alter table private.verification_requests drop constraint if exists verification_requests_status_check;
alter table private.verification_requests add constraint verification_requests_status_check check (status in ('pending', 'approved', 'rejected'));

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
                    from private.verification_requests q where q.user_id = me order by q.created_at desc limit 1) x))
    into r from public.profiles p where p.id = me;
  return r;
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
   where (p_status is null or p_status = 'all' or q.status = p_status)
   order by q.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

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
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note
   where id = p_id;
  if p_approve then update public.profiles set verification = 'moderator' where id = q.user_id; end if;
end $$;

create or replace function private.queue_account_files()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'account_deleted' from storage.objects o
   where (o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = old.id::text)
      or (o.bucket_id = 'chat-media' and (storage.foldername(o.name))[3] = old.id::text)
      or (o.bucket_id = 'board-media' and (storage.foldername(o.name))[1] = old.id::text)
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
end $$;
revoke all on function private.prune_media() from public, anon, authenticated;
