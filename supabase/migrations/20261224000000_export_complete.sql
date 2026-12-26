-- "Download my data" left out feed hearts, feed reports you filed, study rooms and circles you were removed from.
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user),
    'event_checkins', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'checked_in_at', r.checked_in_at) order by r.checked_in_at)
                                 from public.event_rsvps r where r.user_id = p_user and r.checked_in_at is not null), '[]'::jsonb),
    'board_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'created_at', v.created_at) order by v.created_at)
                               from public.board_votes v where v.user_id = p_user), '[]'::jsonb),
    'feed_posts', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'options', f.options, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                              from public.feed_posts f where f.author_id = p_user), '[]'::jsonb),
    'feed_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'option', v.option, 'created_at', v.created_at) order by v.created_at)
                              from public.feed_votes v where v.user_id = p_user), '[]'::jsonb),
    'club_announcements', coalesce((select jsonb_agg(jsonb_build_object('circle_id', a.circle_id, 'body', a.body, 'pinned', a.pinned, 'created_at', a.created_at) order by a.created_at)
                                     from public.club_announcements a where a.author_id = p_user), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'page', f.page, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                            from public.app_feedback f where f.user_id = p_user), '[]'::jsonb),
    'timetable', jsonb_build_object(
      'share', coalesce((select s.share from public.timetable_settings s where s.user_id = p_user), false),
      'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = p_user), '[]'::jsonb)),
    'feed_hearts', coalesce((select jsonb_agg(jsonb_build_object('post_id', h.post_id, 'created_at', h.created_at) order by h.created_at)
                               from public.feed_hearts h where h.user_id = p_user), '[]'::jsonb),
    'feed_reports', coalesce((select jsonb_agg(jsonb_build_object('post_id', r.post_id, 'reason', r.reason, 'status', r.status) order by r.id)
                                from public.feed_reports r where r.reporter_id = p_user), '[]'::jsonb),
    'study_rooms_hosted', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'subject', s.subject, 'started_at', s.started_at) order by s.started_at)
                                      from public.study_rooms s where s.host_id = p_user), '[]'::jsonb),
    'study_rooms_joined', coalesce((select jsonb_agg(jsonb_build_object('room_id', m.room_id, 'joined_at', m.joined_at) order by m.joined_at)
                                      from public.study_room_members m where m.user_id = p_user), '[]'::jsonb),
    'removed_from_circles', coalesce((select jsonb_agg(jsonb_build_object('circle_id', b.circle_id, 'created_at', b.created_at) order by b.created_at)
                                        from public.circle_bans b where b.user_id = p_user), '[]'::jsonb)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;
