-- DOWN for 20261202000000_board_depth.sql
drop policy if exists "board-media read" on storage.objects;
drop policy if exists "board-media insert" on storage.objects;
drop function if exists public.board_vote(uuid, boolean), public.board_votes(uuid[]), public.board_set_photo(uuid, text), public.board_remove_photo(uuid), public.board_photos(uuid[]), public.board_media_read(text);
-- files in the bucket must be removed through the Storage API/dashboard before the bucket can be deleted
alter table public.board_posts drop column if exists image_path;
drop table if exists public.board_votes;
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

revoke all on function private.export_extras(uuid) from public, anon, authenticated;
