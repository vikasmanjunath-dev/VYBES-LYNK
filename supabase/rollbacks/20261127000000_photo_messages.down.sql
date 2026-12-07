do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('vl-prune-media'); end if; end $$;
drop function if exists private.prune_media();
drop trigger if exists group_delete_media on public.group_messages;
drop function if exists private.group_delete_media(), private.check_photo(text, text, uuid);
drop policy if exists "chat-media read" on storage.objects;
drop policy if exists "chat-media insert" on storage.objects;
drop function if exists public.group_send_image(text, uuid, text, text), public.send_image_message(uuid, text, text), public.chat_connection_id(uuid), public.media_read(text), public.media_access(text);
-- group_list reverts by re-applying its 20261125000000 definition; photo columns are dropped:
alter table public.messages drop column if exists image_path;
alter table public.group_messages drop column if exists image_path;
-- the bucket (and its files) must be emptied and removed from the Storage dashboard
