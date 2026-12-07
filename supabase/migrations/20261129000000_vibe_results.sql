-- Vibe quiz result kept on the profile: the top vibe (the "archetype") and a runner-up. Nothing else from the quiz is stored.
create table if not exists public.vibe_results (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  top_vibe   text not null check (top_vibe in ('Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm')),
  runner_up  text check (runner_up is null or (runner_up in ('Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm') and runner_up <> top_vibe)),
  taken_at   timestamptz not null default now()
);
alter table public.vibe_results enable row level security;
revoke all on public.vibe_results from public, anon, authenticated;

create or replace function public.vibe_result_save(p_top text, p_runner text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  begin
    insert into public.vibe_results (user_id, top_vibe, runner_up, taken_at) values (me, p_top, nullif(p_runner, ''), now())
    on conflict (user_id) do update set top_vibe = excluded.top_vibe, runner_up = excluded.runner_up, taken_at = now();
  exception when check_violation then raise exception 'invalid_request';
  end;
end $$;

-- Mine, or anyone's who is not blocked either way and not suspended/banned.
create or replace function public.vibe_result_get(p_user uuid default null)
returns table (top_vibe text, runner_up text, taken_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); target uuid := coalesce(p_user, auth.uid());
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if target <> me and (private.is_blocked_pair(me, target) or private.is_restricted(target)) then return; end if;
  return query select v.top_vibe, v.runner_up, v.taken_at from public.vibe_results v where v.user_id = target;
end $$;

create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;

revoke all on function public.vibe_result_save(text, text), public.vibe_result_get(uuid) from public, anon;
grant execute on function public.vibe_result_save(text, text), public.vibe_result_get(uuid) to authenticated;
