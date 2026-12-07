-- Photo messages (1:1 chats and group chats). Private bucket; access follows chat membership; photos are recompressed on the phone
-- (metadata stripped), JPEG only, 1.5 MB max, 10 per hour, and only from accounts older than 24 hours.
-- Path:  <dm|circle|event|teamup>/<connection-or-group id>/<uploader id>/<random>.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table public.messages add column if not exists image_path text;
alter table public.group_messages add column if not exists image_path text;

-- May this person read/write files under this path? (a 1:1 chat needs an accepted, unblocked connection)
create or replace function public.media_access(p_path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_scope text := split_part(p_path, '/', 1);
  v_id uuid;
begin
  if me is null or p_path !~ '^(dm|circle|event|teamup)/[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9-]{8,64}\.jpg$' then return false; end if;
  v_id := split_part(p_path, '/', 2)::uuid;
  if v_scope = 'dm' then
    return exists (select 1 from public.connections c where c.id = v_id and c.status = 'accepted' and me in (c.requester_id, c.receiver_id)
                    and not private.is_blocked_pair(c.requester_id, c.receiver_id));
  end if;
  return private.group_member(v_scope, v_id, me);
end $$;
revoke all on function public.media_access(text) from public, anon;
grant execute on function public.media_access(text) to authenticated;

-- moderators may open any chat photo (to judge a report)
create or replace function public.media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.media_access(p_path) or private.is_admin(auth.uid())
$$;
revoke all on function public.media_read(text) from public, anon;
grant execute on function public.media_read(text) to authenticated;

drop policy if exists "chat-media read" on storage.objects;
create policy "chat-media read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.media_read(name));
drop policy if exists "chat-media insert" on storage.objects;
create policy "chat-media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[3] = (select auth.uid())::text
              and public.media_access(name) and not private.is_restricted((select auth.uid())));

-- the connection id the app needs to build the upload path
create or replace function public.chat_connection_id(p_with uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select private.chat_connection(auth.uid(), p_with)
$$;
revoke all on function public.chat_connection_id(uuid) from public, anon;
grant execute on function public.chat_connection_id(uuid) to authenticated;

-- shared checks for sending a photo
create or replace function private.check_photo(p_path text, p_scope text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if p_path is null or p_path !~ ('^' || p_scope || '/' || p_id::text || '/' || me::text || '/[A-Za-z0-9-]{8,64}\.jpg$') then raise exception 'invalid_request'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'chat-media' and o.name = p_path) then raise exception 'invalid_request'; end if;
  if exists (select 1 from public.messages m where m.image_path = p_path) or exists (select 1 from public.group_messages g where g.image_path = p_path) then raise exception 'invalid_request'; end if;
  if (select created_at from public.profiles where id = me) > now() - interval '24 hours' then raise exception 'too_new'; end if;
  if (select count(*) from public.messages where sender_id = me and image_path is not null and created_at > now() - interval '1 hour')
   + (select count(*) from public.group_messages where sender_id = me and image_path is not null and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited';
  end if;
end $$;
revoke all on function private.check_photo(text, text, uuid) from public, anon, authenticated;

create or replace function public.send_image_message(p_to uuid, p_path text, p_caption text default null)
returns public.messages language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_c uuid;
  v_cap text := trim(coalesce(p_caption, ''));
  v_out public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  v_c := private.chat_connection(me, p_to);
  if v_c is null then raise exception 'not_connected'; end if;
  if private.is_blocked_pair(me, p_to) or private.is_restricted(p_to) then raise exception 'unavailable'; end if;
  if char_length(v_cap) > 300 then raise exception 'invalid_message'; end if;
  perform private.check_photo(p_path, 'dm', v_c);
  insert into public.messages (connection_id, sender_id, body, image_path)
    values (v_c, me, case when v_cap = '' then '📷 Photo' else v_cap end, p_path) returning * into v_out;
  return v_out;
end $$;

create or replace function public.group_send_image(p_scope text, p_id uuid, p_path text, p_caption text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_cap text := trim(coalesce(p_caption, ''));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  if char_length(v_cap) > 300 then raise exception 'invalid_message'; end if;
  perform private.check_photo(p_path, p_scope, p_id);
  insert into public.group_messages (scope, scope_id, sender_id, body, image_path)
    values (p_scope, p_id, me, case when v_cap = '' then '📷 Photo' else v_cap end, p_path) returning id into v_id;
  return v_id;
end $$;

-- group_list now also returns the photo path (the return type changes, so drop and recreate)
drop function if exists public.group_list(text, uuid, timestamptz, int);
create function public.group_list(p_scope text, p_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (id uuid, sender_id uuid, sender_name text, sender_avatar text, body text, created_at timestamptz, deleted boolean, mine boolean, can_delete boolean, image_path text)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_mgr boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  v_mgr := private.group_manager(p_scope, p_id, me);
  return query
    select m.id, m.sender_id, p.full_name, p.avatar_url,
           case when m.deleted_at is null then m.body else '' end,
           m.created_at, m.deleted_at is not null, m.sender_id = me,
           m.deleted_at is null and (m.sender_id = me or v_mgr),
           case when m.deleted_at is null then m.image_path else null end
      from public.group_messages m
      join public.profiles p on p.id = m.sender_id
     where m.scope = p_scope and m.scope_id = p_id
       and (p_before is null or m.created_at < p_before)
       and (m.sender_id = me or (not private.is_blocked_pair(me, m.sender_id)
                                 and not exists (select 1 from public.mutes mu where mu.muter_id = me and mu.muted_id = m.sender_id)))
     order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;
revoke all on function public.group_list(text, uuid, timestamptz, int) from public, anon;
grant execute on function public.group_list(text, uuid, timestamptz, int) to authenticated;

-- deleting a group photo queues the file for removal (the purge Edge Function deletes it from Storage)
create or replace function private.group_delete_media() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is not null and old.deleted_at is null and new.image_path is not null then
    insert into private.storage_purge (bucket, path, reason) values ('chat-media', new.image_path, 'message_deleted') on conflict (bucket, path) do nothing;
  end if;
  return new;
end $$;
revoke all on function private.group_delete_media() from public, anon, authenticated;
drop trigger if exists group_delete_media on public.group_messages;
create trigger group_delete_media after update of deleted_at on public.group_messages for each row execute function private.group_delete_media();

-- an account is deleted: queue its avatar files AND its chat photos
create or replace function private.queue_account_files()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'account_deleted' from storage.objects o
   where (o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = old.id::text)
      or (o.bucket_id = 'chat-media' and (storage.foldername(o.name))[3] = old.id::text)
  on conflict (bucket, path) do nothing;
  return old;
end $$;
revoke execute on function private.queue_account_files() from public, anon, authenticated;

-- housekeeping: uploads that never became a message, and photos whose message is gone (connection removed, retention, cascade)
create or replace function private.prune_media()
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into private.storage_purge (bucket, path, reason)
  select o.bucket_id, o.name, 'orphan_media' from storage.objects o
   where o.bucket_id = 'chat-media' and o.created_at < now() - interval '1 hour'
     and not exists (select 1 from public.messages m where m.image_path = o.name)
     and not exists (select 1 from public.group_messages g where g.image_path = o.name and g.deleted_at is null)
  on conflict (bucket, path) do nothing;
end $$;
revoke all on function private.prune_media() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-prune-media', '41 3 * * *', 'select private.prune_media()');
  else
    raise notice 'pg_cron is not installed: run select private.prune_media() daily by hand.';
  end if;
end $$;

revoke all on function public.send_image_message(uuid, text, text), public.group_send_image(text, uuid, text, text) from public, anon;
grant execute on function public.send_image_message(uuid, text, text), public.group_send_image(text, uuid, text, text) to authenticated;
