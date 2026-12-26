-- Rollback for 20261223000000_photo_report_only.sql: moderators in scope may open any chat photo again.
create or replace function public.media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.media_access(p_path) or private.admin_can_user(auth.uid(), (case when split_part(p_path, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_path, '/', 3)::uuid end))
$$;
revoke all on function public.media_read(text) from public, anon;
grant execute on function public.media_read(text) to authenticated;
