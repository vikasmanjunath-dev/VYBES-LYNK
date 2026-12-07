-- DOWN for 20261205000000_campus_feed.sql
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('vl-prune-feed'); end if; exception when others then null; end $$;
drop function if exists public.feed_list(text, int, int), public.feed_post(text, text, text[], text, int), public.feed_vote(uuid, int), public.feed_heart(uuid, boolean),
  public.feed_delete(uuid), public.feed_report(uuid, text), public.admin_feed_pending(int), public.admin_feed_decide(uuid, boolean, text),
  public.admin_feed_reports(text, int), public.admin_feed_act(uuid, text, text), public.admin_confession_reveal(uuid, text);
drop function if exists private.prune_feed(), private.feed_view(uuid), private.feed_unsafe(text);
drop table if exists private.confession_reveals;
drop table if exists public.feed_reports, public.feed_hearts, public.feed_votes, public.feed_posts;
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
