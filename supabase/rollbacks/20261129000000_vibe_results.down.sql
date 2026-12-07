drop function if exists public.vibe_result_save(text, text), public.vibe_result_get(uuid);
drop table if exists public.vibe_results;
-- restore the previous export hook (saved filters only)
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;
