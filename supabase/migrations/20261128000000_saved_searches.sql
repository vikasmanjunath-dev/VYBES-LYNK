-- Saved searches (people-search filters kept per person, synced across devices) and a hook for later additions to the data export.
create table if not exists public.saved_filters (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 30),
  filters    jsonb not null check (jsonb_typeof(filters) = 'object' and pg_column_size(filters) < 2048),
  created_at timestamptz not null default now()
);
create index if not exists saved_filters_user_idx on public.saved_filters (user_id, created_at desc);
alter table public.saved_filters enable row level security;
revoke all on public.saved_filters from public, anon, authenticated;

create or replace function public.saved_filter_save(p_name text, p_filters jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_id uuid; v_n text := trim(coalesce(p_name, ''));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if char_length(v_n) not between 1 and 30 or p_filters is null or jsonb_typeof(p_filters) <> 'object' or pg_column_size(p_filters) >= 2048 then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.saved_filters where user_id = me) >= 10 then raise exception 'rate_limited'; end if;
  insert into public.saved_filters (user_id, name, filters) values (me, v_n, p_filters) returning id into v_id;
  return v_id;
end $$;

create or replace function public.saved_filter_list()
returns table (id uuid, name text, filters jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query select s.id, s.name, s.filters, s.created_at from public.saved_filters s where s.user_id = auth.uid() order by s.created_at desc;
end $$;

create or replace function public.saved_filter_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.saved_filters where id = p_id and user_id = auth.uid();
end $$;

-- ---- export hook: later features add their sections to private.export_extras() ----------------------------------------------------------
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;

create or replace function public.export_my_data()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return private.export_my_data_core() || jsonb_build_object(
    'verification_requests', coalesce((select jsonb_agg(jsonb_build_object('method', v.method, 'note', v.note, 'status', v.status,
        'created_at', v.created_at, 'decided_at', v.decided_at, 'decision_note', v.decision_note) order by v.created_at)
        from private.verification_requests v where v.user_id = me), '[]'::jsonb),
    'appeals', coalesce((select jsonb_agg(jsonb_build_object('message', a.message, 'status', a.status, 'created_at', a.created_at,
        'decided_at', a.decided_at, 'decision_note', a.decision_note) order by a.created_at)
        from private.appeals a where a.user_id = me), '[]'::jsonb),
    'group_messages', coalesce((select jsonb_agg(jsonb_build_object('scope', g.scope, 'scope_id', g.scope_id, 'body', case when g.deleted_at is null then g.body else null end,
        'has_photo', g.image_path is not null, 'created_at', g.created_at) order by g.created_at) from public.group_messages g where g.sender_id = me), '[]'::jsonb),
    'muted', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.muted_id, 'created_at', m.created_at) order by m.created_at)
        from public.mutes m where m.muter_id = me), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('platform', d.platform, 'updated_at', d.updated_at) order by d.updated_at)
        from private.device_tokens d where d.user_id = me), '[]'::jsonb)
  ) || private.export_extras(me);
end $$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

revoke all on function public.saved_filter_save(text, jsonb), public.saved_filter_list(), public.saved_filter_delete(uuid) from public, anon;
grant execute on function public.saved_filter_save(text, jsonb), public.saved_filter_list(), public.saved_filter_delete(uuid) to authenticated;
