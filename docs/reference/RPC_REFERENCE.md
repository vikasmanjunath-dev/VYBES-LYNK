# RPC and function reference

> Generated from supabase/migrations/*.sql by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

169 public RPCs (callable by the app as `supabase.rpc(name)`) and 84 private helpers (not reachable from the API). The newest definition of each function is shown.

## Public RPCs

| Function | Arguments | Returns | Definer | Last defined in |
|---|---|---|---|---|
| `ack_warning` | `-` | `void` | yes | `20260101000000` |
| `active_count` | `-` | `int` | yes | `20261112000000` |
| `active_people` | `-` | `table ( id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text, avatar_url text, interests text[], vibes text[], created_at timestamptz, lat double precision, lng double precision, last_seen timestamptz )` | yes | `20261112000000` |
| `active_pins` | `p_since timestamptz default null` | `json` | yes | `20261112000000` |
| `admin_act` | `p_report uuid, p_action text, p_days int default null, p_note text default null` | `void` | yes | `20261216000000` |
| `admin_appeals` | `p_status text default 'pending', p_limit int default 50` | `table (id uuid, user_id uuid, user_name text, message text, status text, created_at timestamptz, sanction text, sanction_note text, decision_note text)` | yes | `20261216000000` |
| `admin_board_act` | `p_report uuid, p_action text, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_board_reports` | `p_status text default 'open', p_limit int default 50` | `table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_id uuid, reporter_name text, post_id uuid, post_title text, post_kind text, post_status text, author_id uuid, author_name text, distinct_reporters bigint)` | yes | `20261217000000` |
| `admin_circle_act` | `p_report uuid, p_action text, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_circle_official` | `p_circle uuid, p_on boolean` | `void` | yes | `20261217000000` |
| `admin_circle_reports` | `p_status text default 'open', p_limit int default 50` | `table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_id uuid, reporter_name text, circle_id uuid, circle_name text, circle_status text, member_count int, owner_id uuid, owner_name text, distinct_reporters bigint)` | yes | `20261217000000` |
| `admin_client_errors` | `p_days int default 7` | `table (fingerprint text, kind text, name text, message text, route text, release text, components text[], total bigint, days_seen bigint, first_seen timestamptz, last_seen timestamptz)` | yes | `20261218000000` |
| `admin_confession_reveal` | `p_post uuid, p_note text` | `jsonb` | yes | `20261228000000` |
| `admin_decide_appeal` | `p_id uuid, p_decision text, p_note text default null` | `void` | yes | `20261216000000` |
| `admin_decide_verification` | `p_id uuid, p_approve boolean, p_note text default null` | `void` | yes | `20261216000000` |
| `admin_event_act` | `p_report uuid, p_action text, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_event_reports` | `p_status text default 'open', p_limit int default 50` | `table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_id uuid, reporter_name text, event_id uuid, event_title text, event_status text, host_id uuid, host_name text, distinct_reporters bigint)` | yes | `20261217000000` |
| `admin_feed_act` | `p_report uuid, p_action text, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_feed_decide` | `p_post uuid, p_approve boolean, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_feed_pending` | `p_limit int default 50` | `table (id uuid, body text, created_at timestamptz)` | yes | `20261217000000` |
| `admin_feed_reports` | `p_status text default 'open', p_limit int default 50` | `table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_name text, post_id uuid, post_kind text, post_body text, post_status text, author_id uuid, author_name text, distinct_reporters bigint)` | yes | `20261217000000` |
| `admin_feedback` | `p_status text default 'new'` | `table (id uuid, kind text, body text, page text, status text, created_at timestamptz, author_name text)` | yes | `20261217000000` |
| `admin_feedback_done` | `p_id uuid` | `void` | yes | `20261217000000` |
| `admin_import_roster` | `p_rows jsonb, p_batch text default null` | `jsonb` | yes | `20261218000000` |
| `admin_insights` | `p_days int default 14` | `jsonb` | yes | `20261218000000` |
| `admin_report_photos` | `p_ids uuid[]` | `table (report_id uuid, path text, note text)` | yes | `20261225000000` |
| `admin_reports` | `p_status text default 'open', p_limit int default 50` | `table ( id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_id uuid, reporter_name text, reported_id uuid, reported_name text, reported_avatar text, reported_report_count bigint, reported_state text, category text, distinct_reporters bigint )` | yes | `20261216000000` |
| `admin_teamup_act` | `p_report uuid, p_action text, p_note text default null` | `void` | yes | `20261217000000` |
| `admin_teamup_reports` | `p_status text default 'open', p_limit int default 50` | `table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_id uuid, reporter_name text, teamup_id uuid, teamup_title text, teamup_status text, author_id uuid, author_name text, distinct_reporters bigint)` | yes | `20261217000000` |
| `admin_verification_photo` | `p_id uuid` | `text` | yes | `20261216000000` |
| `admin_verification_requests` | `p_status text default 'pending', p_limit int default 50` | `table (id uuid, user_id uuid, full_name text, branch text, year smallint, method text, note text, status text, created_at timestamptz, decided_at timestamptz, decision_note text)` | yes | `20261216000000` |
| `admin_verification_stats` | `p_sla_hours int default 24` | `jsonb` | yes | `20261216000000` |
| `am_i_admin` | `-` | `boolean` | yes | `20260101000000` |
| `announce_delete` | `p_id uuid` | `void` | yes | `20261219000000` |
| `announce_feed` | `-` | `table (id uuid, circle_id uuid, circle_name text, body text, pinned boolean, created_at timestamptz)` | yes | `20261212000000` |
| `announce_list` | `p_circle uuid` | `table (id uuid, body text, pinned boolean, created_at timestamptz, author_name text, can_delete boolean)` | yes | `20261210000000` |
| `announce_post` | `p_circle uuid, p_body text, p_pinned boolean default false` | `uuid` | yes | `20261210000000` |
| `appeal_mine` | `-` | `table (status text, created_at timestamptz, decision_note text)` | yes | `20261125000000` |
| `appeal_submit` | `p_message text` | `void` | yes | `20261125000000` |
| `block_user` | `p_id uuid` | `void` | yes | `20260101000000` |
| `board_close` | `p_id uuid, p_closed boolean default true` | `void` | yes | `20261119000000` |
| `board_create` | `p_kind text, p_title text, p_details text default '', p_place text default '', p_subject text default '', p_when_at timestamptz default null, p_days int default null` | `uuid` | yes | `20261207000000` |
| `board_list` | `p_kind text default null, p_query text default null, p_scope text default 'all', p_limit int default 30, p_offset int default 0, p_id uuid default null` | `table (id uuid, kind text, title text, details text, place text, subject text, when_at timestamptz, status text, expires_at timestamptz, created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean)` | yes | `20261207000000` |
| `board_media_read` | `p_path text` | `boolean` | yes | `20261218000000` |
| `board_mentor_matches` | `-` | `table (my_post uuid, my_kind text, id uuid, title text, subject text, details text, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, same_branch boolean)` | yes | `20261206000000` |
| `board_photos` | `p_ids uuid[]` | `table (post_id uuid, image_path text)` | yes | `20261202000000` |
| `board_remove_photo` | `p_post uuid` | `void` | yes | `20261202000000` |
| `board_report` | `p_id uuid, p_reason text` | `void` | yes | `20261119000000` |
| `board_set_photo` | `p_post uuid, p_path text` | `void` | yes | `20261202000000` |
| `board_vote` | `p_post uuid, p_on boolean` | `void` | yes | `20261202000000` |
| `board_votes` | `p_ids uuid[]` | `table (post_id uuid, votes int, mine boolean)` | yes | `20261202000000` |
| `cancel_request` | `p_id uuid` | `void` | yes | `20260101000000` |
| `cancel_verification_request` | `-` | `void` | yes | `20261203000000` |
| `chat_connection_id` | `p_with uuid` | `uuid` | yes | `20261127000000` |
| `chat_reactions` | `p_other uuid` | `TABLE(message_id uuid, user_id uuid, reaction text)` | yes | `20261219000000` |
| `circle_create` | `p_name text, p_description text default '', p_topic text default 'other'` | `uuid` | yes | `20261114000000` |
| `circle_events` | `p_circle uuid` | `table (id uuid, title text, starts_at timestamptz, venue text, category text, going_count int, capacity int, phase text)` | yes | `20261201000000` |
| `circle_join` | `p_id uuid` | `void` | yes | `20261114000000` |
| `circle_leave` | `p_id uuid` | `void` | yes | `20261114000000` |
| `circle_list` | `p_query text default null, p_topic text default null, p_mine boolean default false, p_limit int default 30, p_offset int default 0, p_id uuid default null` | `table (id uuid, name text, description text, topic text, member_count int, meet_at timestamptz, meet_note text, created_at timestamptz, is_member boolean, my_role text, owner_id uuid, owner_name text, is_full boolean, joined_at timestamptz)` | yes | `20261114000000` |
| `circle_members` | `p_id uuid, p_limit int default 50, p_offset int default 0` | `table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, role text, joined_at timestamptz)` | yes | `20261114000000` |
| `circle_remove_member` | `p_circle uuid, p_user uuid, p_ban boolean default true` | `void` | yes | `20261114000000` |
| `circle_report` | `p_id uuid, p_reason text` | `void` | yes | `20261114000000` |
| `circle_set_role` | `p_circle uuid, p_user uuid, p_role text` | `void` | yes | `20261114000000` |
| `circle_update` | `p_id uuid, p_description text, p_topic text, p_meet_at timestamptz, p_meet_note text` | `void` | yes | `20261114000000` |
| `complete_profile` | `p_full_name text, p_usn text, p_branch text, p_course text, p_year int, p_age int, p_accepted_terms boolean, p_no_usn boolean default false` | `void` | yes | `20261123000000` |
| `delete_my_account` | `-` | `void` | yes | `20260101000000` |
| `event_cancel` | `p_id uuid, p_cancelled boolean default true` | `void` | yes | `20261117000000` |
| `event_checkin` | `p_id uuid, p_code text` | `timestamptz` | yes | `20261201000000` |
| `event_checkin_code` | `p_id uuid` | `text` | yes | `20261201000000` |
| `event_clubs` | `p_ids uuid[]` | `table (event_id uuid, circle_id uuid, circle_name text)` | yes | `20261201000000` |
| `event_create` | `p_title text, p_category text, p_starts_at timestamptz, p_ends_at timestamptz default null, p_venue text default '', p_description text default '', p_capacity int default null` | `uuid` | yes | `20261117000000` |
| `event_list` | `p_query text default null, p_category text default null, p_scope text default 'upcoming', p_limit int default 30, p_offset int default 0, p_id uuid default null` | `table (id uuid, title text, description text, category text, venue text, starts_at timestamptz, ends_at timestamptz, capacity int, phase text, created_at timestamptz, host_id uuid, host_name text, host_avatar text, is_mine boolean, going_count int, interested_count int, my_rsvp text, friends_going int, friend_names text[])` | yes | `20261117000000` |
| `event_report` | `p_id uuid, p_reason text` | `void` | yes | `20261117000000` |
| `event_rsvp` | `p_id uuid, p_status text` | `void` | yes | `20261228000000` |
| `event_set_club` | `p_event uuid, p_circle uuid` | `void` | yes | `20261201000000` |
| `event_stats` | `p_id uuid` | `TABLE(going integer, interested integer, waitlist integer, checked_in integer, capacity integer, phase text)` | yes | `20261219000000` |
| `event_update` | `p_id uuid, p_description text, p_venue text, p_starts_at timestamptz, p_ends_at timestamptz, p_capacity int` | `void` | yes | `20261201000000` |
| `event_waitlist_position` | `p_id uuid` | `int` | yes | `20261201000000` |
| `export_my_data` | `-` | `jsonb` | yes | `20261128000000` |
| `feed_delete` | `p_post uuid` | `void` | yes | `20261205000000` |
| `feed_enabled` | `-` | `boolean` | yes | `20261220000000` |
| `feed_heart` | `p_post uuid, p_on boolean default true` | `void` | yes | `20261205000000` |
| `feed_list` | `p_kind text default null, p_limit int default 30, p_offset int default 0` | `table (id uuid, kind text, body text, options text[], mood text, status text, created_at timestamptz, expires_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean, hearts bigint, hearted boolean, my_vote int, counts bigint[])` | yes | `20261205000000` |
| `feed_post` | `p_kind text, p_body text, p_options text[] default null, p_mood text default null, p_days int default null` | `uuid` | yes | `20261205000000` |
| `feed_report` | `p_post uuid, p_reason text` | `void` | yes | `20261205000000` |
| `feed_vote` | `p_post uuid, p_option int` | `void` | yes | `20261205000000` |
| `feedback_send` | `p_kind text, p_body text, p_page text default null` | `uuid` | yes | `20261214000000` |
| `get_connection_contacts` | `p_other uuid` | `jsonb` | yes | `20261111000000` |
| `group_delete` | `p_message uuid` | `void` | yes | `20261219000000` |
| `group_list` | `p_scope text, p_id uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50` | `TABLE(id uuid, sender_id uuid, sender_name text, sender_avatar text, body text, created_at timestamp with time zone, deleted boolean, mine boolean, can_delete boolean, image_path text)` | yes | `20261219000000` |
| `group_mark_read` | `p_scope text, p_id uuid` | `void` | yes | `20261219000000` |
| `group_report` | `p_message uuid, p_reason text` | `void` | yes | `20261225000000` |
| `group_send` | `p_scope text, p_id uuid, p_body text` | `uuid` | yes | `20261125000000` |
| `group_send_image` | `p_scope text, p_id uuid, p_path text, p_caption text default null` | `uuid` | yes | `20261127000000` |
| `group_set_notify` | `p_scope text, p_id uuid, p_notify boolean` | `void` | yes | `20261126000000` |
| `group_unread` | `-` | `TABLE(scope text, scope_id uuid, name text, unread bigint, last_at timestamp with time zone, notify boolean)` | yes | `20261225000000` |
| `health` | `-` | `jsonb` | yes | `20261113000100` |
| `in_group` | `p_scope text, p_id uuid` | `boolean` | yes | `20261225000000` |
| `list_blocked` | `-` | `table (id uuid, full_name text, avatar_url text, created_at timestamptz)` | yes | `20260101000000` |
| `list_messages` | `p_with uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50` | `SETOF messages` | yes | `20261219000000` |
| `list_muted` | `-` | `table (id uuid, full_name text, avatar_url text, created_at timestamptz)` | yes | `20261125000000` |
| `mark_read` | `p_with uuid` | `void` | yes | `20261219000000` |
| `media_access` | `p_path text` | `boolean` | yes | `20261219000000` |
| `media_read` | `p_path text` | `boolean` | yes | `20261225000000` |
| `mute_user` | `p_id uuid` | `void` | yes | `20261125000000` |
| `mutual_connections` | `p_other uuid` | `table (user_id uuid, full_name text, avatar_url text, total int)` | yes | `20261118000000` |
| `my_milestones` | `-` | `jsonb` | yes | `20261204000000` |
| `my_report_outcomes` | `p_limit integer DEFAULT 30` | `TABLE(kind text, subject text, created_at timestamp with time zone, resolved_at timestamp with time zone, outcome text)` | yes | `20261225000000` |
| `my_status` | `-` | `jsonb` | yes | `20260101000000` |
| `my_verification` | `-` | `jsonb` | yes | `20261203000000` |
| `needs_onboarding` | `-` | `boolean` | yes | `20261122000000` |
| `official_clubs` | `-` | `TABLE(id uuid, name text, topic text, member_count integer)` | yes | `20261219000000` |
| `purge_claim` | `p_limit integer DEFAULT 50` | `TABLE(id bigint, bucket text, path text)` | yes | `20261225000000` |
| `purge_done` | `p_ids bigint[]` | `integer` | yes | `20261111000100` |
| `push_claim` | `p_limit int default 50` | `table (id bigint, title text, body text, url text, tokens jsonb)` | yes | `20261125000000` |
| `push_done` | `p_ids bigint[], p_dead_tokens text[] default '{}'` | `integer` | yes | `20261125000000` |
| `react_message` | `p_message uuid, p_reaction text` | `void` | yes | `20261119000000` |
| `record_location_consent` | `-` | `void` | yes | `20260101000000` |
| `register_device` | `p_token text, p_platform text` | `void` | yes | `20261125000000` |
| `report_client_error` | `p_kind text, p_name text, p_message text, p_route text, p_release text default 'dev', p_components text[] default '{}'` | `void` | yes | `20261209000000` |
| `report_message` | `p_message uuid, p_reason text, p_category text DEFAULT 'other'::text` | `void` | yes | `20261225000000` |
| `report_user` | `p_id uuid, p_reason text, p_category text default 'other'` | `void` | yes | `20261112000100` |
| `request_verification` | `p_method text, p_note text default ''` | `void` | yes | `20261123000000` |
| `request_verification_id` | `p_note text, p_path text` | `void` | yes | `20261203000000` |
| `respond_request` | `p_id uuid, p_accept boolean` | `public.connections` | yes | `20260101000000` |
| `room_close` | `p_id uuid` | `void` | yes | `20261206000000` |
| `room_create` | `p_name text, p_subject text default '', p_focus int default 25, p_break int default 5` | `uuid` | yes | `20261206000000` |
| `room_join` | `p_id uuid` | `void` | yes | `20261228000000` |
| `room_leave` | `p_id uuid` | `void` | yes | `20261206000000` |
| `room_list` | `-` | `table (id uuid, name text, subject text, focus_min smallint, break_min smallint, started_at timestamptz, ends_at timestamptz, host_id uuid, host_name text, host_avatar text, member_count bigint, is_member boolean, is_host boolean)` | yes | `20261206000000` |
| `room_members` | `p_id uuid` | `table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, is_host boolean, is_me boolean)` | yes | `20261206000000` |
| `saved_filter_delete` | `p_id uuid` | `void` | yes | `20261128000000` |
| `saved_filter_list` | `-` | `table (id uuid, name text, filters jsonb, created_at timestamptz)` | yes | `20261128000000` |
| `saved_filter_save` | `p_name text, p_filters jsonb` | `uuid` | yes | `20261128000000` |
| `search_people` | `p_query text default null, p_branch text default null, p_course text default null, p_year int default null, p_age_min int default null, p_age_max int default null, p_interests text[] default null, p_vibes text[] default null, p_limit int default 30, p_offset int default 0` | `table ( id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text, avatar_url text, interests text[], vibes text[], created_at timestamptz )` | yes | `20261228000000` |
| `send_image_message` | `p_to uuid, p_path text, p_caption text default null` | `public.messages` | yes | `20261127000000` |
| `send_message` | `p_to uuid, p_body text` | `public.messages` | yes | `20260101000000` |
| `send_request` | `p_receiver uuid` | `public.connections` | yes | `20261113000000` |
| `set_ghost` | `p_on boolean` | `void` | yes | `20260101000000` |
| `set_live_timer` | `p_minutes integer` | `timestamptz` | yes | `20261130000000` |
| `set_usn` | `p_usn text` | `void` | yes | `20261123000000` |
| `stop_live` | `-` | `void` | yes | `20260101000000` |
| `suggested_people` | `p_limit int default 10, p_offset int default 0` | `table ( id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text, avatar_url text, interests text[], vibes text[], created_at timestamptz, score int, shared_interests text[], shared_vibes text[], shared_circles text[], mutuals int, cross_branch boolean )` | yes | `20261115000000` |
| `teamup_close` | `p_id uuid, p_closed boolean default true` | `void` | yes | `20261116000000` |
| `teamup_create` | `p_kind text, p_title text, p_details text default '', p_subject text default '', p_slots int default 1, p_days int default 14` | `uuid` | yes | `20261116000000` |
| `teamup_decide` | `p_id uuid, p_user uuid, p_accept boolean` | `void` | yes | `20261116000000` |
| `teamup_list` | `p_query text default null, p_kind text default null, p_mine boolean default false, p_limit int default 30, p_offset int default 0, p_id uuid default null` | `table (id uuid, kind text, title text, details text, subject text, slots int, accepted_count int, status text, expires_at timestamptz, created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean, my_response text, pending_count int)` | yes | `20261116000000` |
| `teamup_report` | `p_id uuid, p_reason text` | `void` | yes | `20261116000000` |
| `teamup_respond` | `p_id uuid, p_note text default ''` | `void` | yes | `20261116000000` |
| `teamup_responses` | `p_id uuid` | `table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, note text, status text, created_at timestamptz)` | yes | `20261116000000` |
| `teamup_team` | `p_id uuid` | `table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, is_author boolean)` | yes | `20261116000000` |
| `teamup_update` | `p_id uuid, p_details text, p_slots int` | `void` | yes | `20261116000000` |
| `teamup_withdraw` | `p_id uuid` | `void` | yes | `20261116000000` |
| `timetable_get` | `-` | `jsonb` | yes | `20261219000000` |
| `timetable_overlap` | `p_other uuid` | `table (day smallint, start_min int, end_min int)` | yes | `20261206000000` |
| `timetable_save` | `p_slots jsonb` | `void` | yes | `20261206000000` |
| `timetable_set_share` | `p_on boolean` | `void` | yes | `20261206000000` |
| `unblock_user` | `p_id uuid` | `void` | yes | `20260101000000` |
| `unconnect` | `p_id uuid` | `void` | yes | `20260101000000` |
| `unmute_user` | `p_id uuid` | `void` | yes | `20261125000000` |
| `unread_counts` | `-` | `TABLE(sender_id uuid, n bigint)` | yes | `20261225000000` |
| `unregister_device` | `p_token text` | `void` | yes | `20261125000000` |
| `update_presence` | `p_lat double precision, p_lng double precision` | `text` | yes | `20261208000000` |
| `usn_available` | `p_usn text` | `boolean` | yes | `20260101000000` |
| `verification_status` | `p_ids uuid[]` | `TABLE(id uuid, verification text)` | yes | `20261219000000` |
| `verify_media_read` | `p_path text` | `boolean` | yes | `20261216000000` |
| `vibe_result_get` | `p_user uuid DEFAULT NULL::uuid` | `TABLE(top_vibe text, runner_up text, taken_at timestamp with time zone)` | yes | `20261219000000` |
| `vibe_result_save` | `p_top text, p_runner text default null` | `void` | yes | `20261129000000` |

## Private helpers

| Function | Arguments | Returns | Last defined in |
|---|---|---|---|
| `add_to_report` | `p_reporter uuid, p_reported uuid, p_path text, p_line text, p_category text` | `boolean` | `20261225000000` |
| `admin_can` | `me uuid, p_campus uuid` | `boolean` | `20261215000000` |
| `admin_can_user` | `me uuid, target uuid` | `boolean` | `20261215000000` |
| `assert_active` | `-` | `void` | `20260101000000` |
| `board_limit` | `k text` | `int` | `20261119000000` |
| `board_view` | `p_viewer uuid` | `table (id uuid, kind text, title text, details text, place text, subject text, when_at timestamptz, status text, expires_at timestamptz, created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean)` | `20261119000000` |
| `campus_bounds` | `u uuid` | `jsonb` | `20261208000000` |
| `can_see_on_map` | `viewer uuid, owner uuid` | `boolean` | `20260101000000` |
| `career_scam` | `t text` | `boolean` | `20261207000000` |
| `cfg` | `k text` | `jsonb` | `20261220000000` |
| `cfg_secret` | `k text` | `jsonb` | `20261113000000` |
| `chat_connection` | `a uuid, b uuid` | `uuid` | `20260101000000` |
| `check_avatar_url` | `-` | `trigger` | `20261111000100` |
| `check_photo` | `p_path text, p_scope text, p_id uuid` | `void` | `20261127000000` |
| `checkin_code` | `-` | `text` | `20261201000000` |
| `circle_count_trg` | `-` | `trigger` | `20261114000000` |
| `circle_owner_left_trg` | `-` | `trigger` | `20261114000000` |
| `circle_role` | `p_circle uuid, p_user uuid` | `text` | `20261114000000` |
| `circle_text` | `t text, p_keep_newlines boolean default false` | `text` | `20261114000000` |
| `circle_throttle` | `p_kind text, p_limit int, p_window interval default interval '1 hour'` | `void` | `20261114000000` |
| `circle_view` | `p_viewer uuid` | `table (id uuid, name text, description text, topic text, member_count int, meet_at timestamptz, meet_note text, created_at timestamptz, is_member boolean, my_role text, owner_id uuid, owner_name text, is_full boolean, joined_at timestamptz)` | `20261114000000` |
| `clean_message` | `-` | `trigger` | `20261113000000` |
| `clean_text` | `t text, keep_newlines boolean default false` | `text` | `20261113000000` |
| `clear_stale_presence` | `-` | `integer` | `20261130000000` |
| `default_campus` | `-` | `uuid` | `20261208000000` |
| `distance_m` | `lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision` | `double precision` | `20261113000000` |
| `email_hash` | `p_email text` | `text` | `20261111000000` |
| `event_limit` | `k text` | `int` | `20261117000000` |
| `event_promote` | `p_event uuid` | `void` | `20261201000000` |
| `event_view` | `p_viewer uuid` | `table (id uuid, title text, description text, category text, venue text, starts_at timestamptz, ends_at timestamptz, capacity int, phase text, created_at timestamptz, host_id uuid, host_name text, host_avatar text, is_mine boolean, going_count int, interested_count int, my_rsvp text, friends_going int, friend_names text[])` | `20261117000000` |
| `export_extras` | `p_user uuid` | `jsonb` | `20261225000000` |
| `feed_gate` | `-` | `trigger` | `20261220000000` |
| `feed_on` | `-` | `boolean` | `20261220000000` |
| `feed_unsafe` | `t text` | `boolean` | `20261205000000` |
| `feed_view` | `p_viewer uuid` | `TABLE(id uuid, kind text, body text, options text[], mood text, status text, created_at timestamp with time zone, expires_at timestamp with time zone, author_id uuid, is_mine boolean)` | `20261226000000` |
| `group_delete_media` | `-` | `trigger` | `20261127000000` |
| `group_manager` | `p_scope text, p_id uuid, p_user uuid` | `boolean` | `20261218000000` |
| `group_member` | `p_scope text, p_id uuid, p_user uuid` | `boolean` | `20261125000000` |
| `group_on_delete` | `-` | `trigger` | `20261228000000` |
| `group_on_message` | `-` | `trigger` | `20261126000000` |
| `group_recipients` | `p_scope text, p_id uuid` | `setof uuid` | `20261126000000` |
| `handle_new_user` | `-` | `trigger` | `20261123000000` |
| `hold_photo` | `p_reporter uuid, p_reported uuid, p_path text` | `void` | `20261225000000` |
| `import_usn_roster` | `p_rows jsonb, p_batch text default null` | `table (imported int, skipped int)` | `20261111000000` |
| `is_admin` | `u uuid` | `boolean` | `20260101000000` |
| `is_blocked_pair` | `a uuid, b uuid` | `boolean` | `20261208000000` |
| `is_chat_member` | `conn uuid, u uuid` | `boolean` | `20260101000000` |
| `is_restricted` | `u uuid` | `boolean` | `20261122000000` |
| `is_super_admin` | `u uuid` | `boolean` | `20261215000000` |
| `map_rows` | `p_viewer uuid, p_since timestamptz default null` | `table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz, changed_at timestamptz, is_pin boolean)` | `20261226000000` |
| `move_pepper_to_vault` | `-` | `text` | `20261120000000` |
| `normalize_profile` | `-` | `trigger` | `20261113000000` |
| `presence_expire` | `-` | `trigger` | `20261228000000` |
| `presence_guard` | `-` | `trigger` | `20261111000100` |
| `presence_touch` | `-` | `trigger` | `20261112000000` |
| `preserve_sanction_on_delete` | `-` | `trigger` | `20261111000000` |
| `profile_campus` | `-` | `trigger` | `20261208000000` |
| `profile_campus_lock` | `) -- security invoker on purpose: current_user is the caller's role returns trigger language plpgsql set search_path = '' as $$ begin if new.campus_id is distinct from old.campus_id and current_user in ('authenticated', 'anon') then raise exception 'forbidden'; end if; return new; end $$; revoke all on function private.profile_campus_lock() from public, anon, authenticated; drop trigger if exists profile_campus_lock on public.profiles; create trigger profile_campus_lock before update of campus_id on public.profiles for each row execute function private.profile_campus_lock(); create or replace function private.same_campus(a uuid, b uuid` | `boolean` | `20261208000000` |
| `prune_announcements` | `-` | `void` | `20261210000000` |
| `prune_expired` | `-` | `void` | `20261119000000` |
| `prune_extra` | `-` | `void` | `20261126000000` |
| `prune_feed` | `-` | `void` | `20261205000000` |
| `prune_feedback` | `-` | `void` | `20261214000000` |
| `prune_media` | `-` | `void` | `20261203000000` |
| `prune_monitor` | `-` | `void` | `20261209000000` |
| `prune_study` | `-` | `void` | `20261206000000` |
| `push_enqueue` | `p_to uuid, p_title text, p_body text, p_url text` | `void` | `20261125000000` |
| `push_on_message` | `-` | `trigger` | `20261125000000` |
| `push_on_report` | `-` | `trigger` | `20261225000000` |
| `push_on_request` | `-` | `trigger` | `20261125000000` |
| `queue_account_files` | `-` | `trigger` | `20261203000000` |
| `queue_old_avatar` | `-` | `trigger` | `20261111000100` |
| `refresh_verification` | `u uuid` | `void` | `20261123000000` |
| `room_view` | `p_viewer uuid` | `table (id uuid, name text, subject text, focus_min smallint, break_min smallint, started_at timestamptz, ends_at timestamptz, host_id uuid, host_name text, host_avatar text, member_count bigint, is_member boolean, is_host boolean)` | `20261206000000` |
| `scrub` | `t text` | `text` | `20261209000000` |
| `sync_age` | `-` | `trigger` | `20260101000000` |
| `sync_verification` | `-` | `trigger` | `20261123000000` |
| `teamup_limit` | `k text` | `int` | `20261116000000` |
| `teamup_recount` | `p_id uuid` | `void` | `20261116000000` |
| `teamup_resp_trg` | `-` | `trigger` | `20261116000000` |
| `teamup_view` | `p_viewer uuid` | `table (id uuid, kind text, title text, details text, subject text, slots int, accepted_count int, status text, expires_at timestamptz, created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean, my_response text, pending_count int)` | `20261116000000` |
| `text_array_ok` | `arr text[], max_items int, max_len int` | `boolean` | `20260101000000` |
| `usn_hash` | `p_usn text` | `text` | `20261111000000` |
| `year_limit` | `-` | `trigger` | `20261222000000` |
