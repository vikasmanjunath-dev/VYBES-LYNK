-- Boards depth: upvotes on notes, and a photo on lost / found posts.
-- Photos: private bucket `board-media` (JPEG, 1.5 MB, recompressed on the phone with metadata stripped), path <uploader id>/<random>.jpg.
-- Anyone who may SEE the post may read its photo (signed links, 1 hour); moderators can read any. Photos go when the post goes.

-- ---- upvotes (notes) -------------------------------------------------------------------------------------------------------------
create table if not exists public.board_votes (
  post_id    uuid not null references public.board_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists board_votes_user_idx on public.board_votes (user_id);
alter table public.board_votes enable row level security;
revoke all on public.board_votes from public, anon, authenticated;

-- Upvote (or take it back) on a note you can see. Not your own note.
create or replace function public.board_vote(p_post uuid, p_on boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v from private.board_view(me) x where x.id = p_post;
  if not found or v.kind <> 'notes' or v.is_mine or v.status <> 'open' then raise exception 'unavailable'; end if;
  perform private.circle_throttle('board_vote', 120);
  if coalesce(p_on, true) then
    insert into public.board_votes (post_id, user_id) values (p_post, me) on conflict do nothing;
  else
    delete from public.board_votes where post_id = p_post and user_id = me;
  end if;
end $$;

-- Vote counts for posts I can see (and whether I voted). Counts only: nobody learns who voted.
create or replace function public.board_votes(p_ids uuid[])
returns table (post_id uuid, votes int, mine boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query
  select v.id, (select count(*)::int from public.board_votes x where x.post_id = v.id),
         exists (select 1 from public.board_votes x where x.post_id = v.id and x.user_id = me)
    from private.board_view(me) v
   where v.id = any (p_ids[1:60]) and v.kind = 'notes';
end $$;

-- ---- photos ----------------------------------------------------------------------------------------------------------------------
alter table public.board_posts add column if not exists image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('board-media', 'board-media', false, 1572864, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- May I read this file? The uploader, a moderator, or anyone who can currently see a post that uses it.
create or replace function public.board_media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_path))[1] = auth.uid()::text
      or private.is_admin(auth.uid())
      or exists (select 1 from public.board_posts b join private.board_view(auth.uid()) v on v.id = b.id where b.image_path = p_path)
$$;
revoke all on function public.board_media_read(text) from public, anon;
grant execute on function public.board_media_read(text) to authenticated;

drop policy if exists "board-media read" on storage.objects;
create policy "board-media read" on storage.objects for select to authenticated
  using (bucket_id = 'board-media' and public.board_media_read(name));
drop policy if exists "board-media insert" on storage.objects;
create policy "board-media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'board-media' and (storage.foldername(name))[1] = (select auth.uid())::text and not private.is_restricted((select auth.uid())));

-- Put an uploaded photo on my own lost / found post (replaces the old one).
create or replace function public.board_set_photo(p_post uuid, p_path text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.board_posts;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into b from public.board_posts where id = p_post and author_id = me and status = 'open' and expires_at > now() for update;
  if not found or b.kind not in ('lost', 'found') then raise exception 'unavailable'; end if;
  if p_path is null or p_path !~ ('^' || me::text || '/[A-Za-z0-9-]{8,64}\.jpg$') then raise exception 'invalid_request'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'board-media' and o.name = p_path) then raise exception 'invalid_request'; end if;
  if exists (select 1 from public.board_posts x where x.image_path = p_path) then raise exception 'invalid_request'; end if;
  if (select created_at from public.profiles where id = me) > now() - interval '24 hours' then raise exception 'too_new'; end if;
  perform private.circle_throttle('board_photo', 10, interval '24 hours');
  if b.image_path is not null then
    insert into private.storage_purge (bucket, path, reason) values ('board-media', b.image_path, 'photo_replaced') on conflict (bucket, path) do nothing;
  end if;
  update public.board_posts set image_path = p_path, updated_at = now() where id = p_post;
end $$;

create or replace function public.board_remove_photo(p_post uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_old text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select image_path into v_old from public.board_posts where id = p_post and author_id = me for update;
  if v_old is null then return; end if;
  insert into private.storage_purge (bucket, path, reason) values ('board-media', v_old, 'photo_removed') on conflict (bucket, path) do nothing;
  update public.board_posts set image_path = null, updated_at = now() where id = p_post;
end $$;

-- Photo paths for the posts I can see.
create or replace function public.board_photos(p_ids uuid[])
returns table (post_id uuid, image_path text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query select b.id, b.image_path from public.board_posts b join private.board_view(me) v on v.id = b.id
   where b.id = any (p_ids[1:60]) and b.image_path is not null;
end $$;

-- ---- cleanup: account deletion and orphan sweep also cover board-media ---------------------------------------------------------------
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

-- ---- export hook: every key so far ---------------------------------------------------------------------------------------------------
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user),
    'event_checkins', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'checked_in_at', r.checked_in_at) order by r.checked_in_at)
                                 from public.event_rsvps r where r.user_id = p_user and r.checked_in_at is not null), '[]'::jsonb),
    'board_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'created_at', v.created_at) order by v.created_at)
                               from public.board_votes v where v.user_id = p_user), '[]'::jsonb)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;

revoke all on function public.board_vote(uuid, boolean), public.board_votes(uuid[]), public.board_set_photo(uuid, text), public.board_remove_photo(uuid), public.board_photos(uuid[]) from public, anon;
grant execute on function public.board_vote(uuid, boolean), public.board_votes(uuid[]), public.board_set_photo(uuid, text), public.board_remove_photo(uuid), public.board_photos(uuid[]) to authenticated;
