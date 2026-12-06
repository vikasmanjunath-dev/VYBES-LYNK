-- DOWN for 20261119000000_p8_boards_reactions.sql: removes boards and reactions and restores the P4 export_my_data() and prune_expired().
drop function if exists public.chat_reactions(uuid), public.react_message(uuid, text), public.admin_board_act(uuid, text, text), public.admin_board_reports(text, int),
  public.board_report(uuid, text), public.board_close(uuid, boolean), public.board_create(text, text, text, text, text, timestamptz, int),
  public.board_list(text, text, text, int, int, uuid);
drop function if exists private.board_view(uuid), private.board_limit(text);
drop table if exists public.message_reactions, public.board_reports, public.board_posts;
delete from private.api_log where kind in ('board_create', 'board_act', 'react');

create or replace function public.export_my_data()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_out jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from private.api_log where user_id = me and kind = 'export' and created_at > now() - interval '1 hour')
       >= (private.cfg('export_per_hour') #>> '{}')::int then
    raise exception 'rate_limited';
  end if;
  insert into private.api_log (user_id, kind) values (me, 'export');

  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at) from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'usn_hash' from public.profiles p where p.id = me),
    'private_settings', (select to_jsonb(pp) from public.profile_private pp where pp.user_id = me),
    'presence', (select to_jsonb(pr) - 'changed_at' from public.presence pr where pr.user_id = me),
    'connections', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.connections c
                              where me in (c.requester_id, c.receiver_id)), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from public.blocks b where b.blocker_id = me), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.messages m
                           join public.connections c on c.id = m.connection_id where me in (c.requester_id, c.receiver_id)), '[]'::jsonb),
    'reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reported_id', r.reported_id, 'category', r.category,
                                'reason', r.reason, 'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.reports r where r.reporter_id = me), '[]'::jsonb),
    'circles', coalesce((select jsonb_agg(jsonb_build_object('circle_id', m.circle_id, 'name', c.name, 'role', m.role, 'joined_at', m.joined_at)
                                order by m.joined_at) from public.circle_members m join public.circles c on c.id = m.circle_id
                          where m.user_id = me), '[]'::jsonb),
    'circle_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'circle_id', r.circle_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.circle_reports r where r.reporter_id = me), '[]'::jsonb),
    'teamups', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'details', t.details, 'subject', t.subject,
                                'slots', t.slots, 'status', t.status, 'expires_at', t.expires_at, 'created_at', t.created_at) order by t.created_at)
                                from public.teamups t where t.author_id = me), '[]'::jsonb),
    'teamup_responses', coalesce((select jsonb_agg(jsonb_build_object('teamup_id', r.teamup_id, 'note', r.note, 'status', r.status, 'created_at', r.created_at)
                                order by r.created_at) from public.teamup_responses r where r.user_id = me), '[]'::jsonb),
    'teamup_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'teamup_id', r.teamup_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.teamup_reports r where r.reporter_id = me), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'category', e.category, 'venue', e.venue, 'starts_at', e.starts_at,
                                'ends_at', e.ends_at, 'capacity', e.capacity, 'status', e.status, 'created_at', e.created_at) order by e.created_at)
                                from public.events e where e.host_id = me), '[]'::jsonb),
    'event_rsvps', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.event_rsvps r where r.user_id = me), '[]'::jsonb),
    'event_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'event_id', r.event_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.event_reports r where r.reporter_id = me), '[]'::jsonb),
    'moderation', (select jsonb_build_object('status', s.status, 'until', s.until) from private.sanctions s where s.user_id = me),
    'not_included', jsonb_build_array('reports other people made about you and moderator notes (they contain other people''s data)',
                                      'internal fingerprints used for sign-up checks')
  ) into v_out;
  return v_out;
end $$;

create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
declare v_days int := nullif(private.cfg('chat_retention_days') #>> '{}', 'null')::int;
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
  delete from private.api_log where created_at < now() - interval '2 days';
  delete from private.request_log where created_at < now() - interval '2 days';   -- the rate limit only looks back 1 hour
  delete from public.circle_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  delete from public.teamups where expires_at < now() - interval '30 days' or (status = 'closed' and updated_at < now() - interval '30 days');
  delete from public.teamup_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  delete from public.events where coalesce(ends_at, starts_at + interval '3 hours') < now() - interval '30 days';
  delete from public.event_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;
