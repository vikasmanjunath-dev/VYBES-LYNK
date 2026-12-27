# Migration history

> Generated from supabase/migrations/*.sql by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

| # | File | Purpose (first comment line) | Tables created | Functions | Rollback |
|---|---|---|---|---|---|
| 1 | `20260101000000_init.sql` | ===================================================================== | `private.config`, `public.profiles`, `public.profile_private`, `public.presence`, `public.connections`, `public.blocks`, `public.reports`, `private.request_log`, `private.admins`, `private.sanctions`, `public.messages` | 40 | no |
| 2 | `20261111000000_g1_sanctions_signup.sql` | ===================================================================== | `private.banned_usn`, `private.report_evidence`, `private.usn_roster` | 11 | yes |
| 3 | `20261111000100_g1_privacy_storage.sql` | ===================================================================== | `private.storage_purge` | 9 | yes |
| 4 | `20261112000000_g2_performance.sql` | Group 2 / performance (audit Pf-01, Pf-02, Pf-03).  Idempotent.  Down: supabase/rollbacks/20261112000000_g2_performance.down.sql | - | 5 | yes |
| 5 | `20261112000100_g2_privacy_abuse.sql` | Group 2 / privacy + abuse (audit Sa-02, Sa-03, P-02, P-03).  Idempotent.  Down: supabase/rollbacks/20261112000100_g2_privacy_abuse.down.sql | `private.api_log` | 6 | yes |
| 6 | `20261113000000_g3_abuse_retention.sql` | Group 3 (2026-11-10 audit): R-02 send_request race, R-05 log pruning, Sa-05 movement plausibility, Sa-06 text hygiene, | - | 11 | yes |
| 7 | `20261113000100_g3_health.sql` | Group 3 / D-02: a tiny health probe for uptime monitors. Idempotent. Down: rollbacks/20261113000100_g3_health.down.sql | - | 1 | yes |
| 8 | `20261114000000_p1_circles.sql` | P1 Interest circles. Idempotent. Down: rollbacks/20261114000000_p1_circles.down.sql | `public.circles`, `public.circle_members`, `public.circle_bans`, `public.circle_reports` | 20 | yes |
| 9 | `20261115000000_p2_vibe_match.sql` | P2 Vibe match. Idempotent. Down: rollbacks/20261115000000_p2_vibe_match.down.sql | - | 0 | yes |
| 10 | `20261116000000_p3_teamups.sql` | P3 Team-ups (study buddy / project team posts). Idempotent. Down: rollbacks/20261116000000_p3_teamups.down.sql | `public.teamups`, `public.teamup_responses`, `public.teamup_reports` | 18 | yes |
| 11 | `20261117000000_p4_events.sql` | P4 Campus events + RSVP. Idempotent. Down: rollbacks/20261117000000_p4_events.down.sql | `public.events`, `public.event_rsvps`, `public.event_reports` | 12 | yes |
| 12 | `20261118000000_p6_trust.sql` | P6 Trust: what happened to my reports, and mutual connections. Idempotent. Down: rollbacks/20261118000000_p6_trust.down.sql | - | 2 | yes |
| 13 | `20261119000000_p8_boards_reactions.sql` | P8 Boards (lost & found, ride share, notes, mentor offers/asks) + message reactions. Idempotent. Down: rollbacks/20261119000000_p8_boards_reactions.down.sql | `public.board_posts`, `public.board_reports`, `public.message_reactions` | 12 | yes |
| 14 | `20261120000000_vault_pepper_fix.sql` | Fix: private.move_pepper_to_vault() looked for vault.create_secret(text,text,text) which does not exist on current | - | 1 | yes |
| 15 | `20261121000000_allowed_emails.sql` | Individual e-mail exceptions to the college-domain rule. Idempotent. Down: rollbacks/20261121000000_allowed_emails.down.sql | - | 1 | yes |
| 16 | `20261122000000_google_signin.sql` | Google sign-in. Idempotent. Down: rollbacks/20261122000000_google_signin.down.sql | - | 5 | yes |
| 17 | `20261123000000_verification.sql` | Verified-student status (never blocks anything; others just see a red "!" next to an unverified person). Idempotent. | `private.verification_requests` | 10 | yes |
| 18 | `20261124000000_board_kinds.sql` | More board kinds: study_now (who is studying now), canteen_split (share a food order), skill_swap (I teach X, I want Y). Idempotent. | - | 2 | yes |
| 19 | `20261125000000_group_chat_safety.sql` | Group chat (circles, events, team-ups), mute, sanction appeals, verification in the data export, | `public.group_messages`, `public.mutes`, `private.appeals`, `private.device_tokens`, `private.push_outbox` | 22 | yes |
| 20 | `20261126000000_group_chat_depth.sql` | Group chat depth: instant "something changed" signals (no message content), unread counts, per-group notification mute, group push. | `public.group_signals`, `public.group_reads` | 7 | yes |
| 21 | `20261127000000_photo_messages.sql` | Photo messages (1:1 chats and group chats). Private bucket; access follows chat membership; photos are recompressed on the phone | - | 9 | yes |
| 22 | `20261128000000_saved_searches.sql` | Saved searches (people-search filters kept per person, synced across devices) and a hook for later additions to the data export. | `public.saved_filters` | 5 | yes |
| 23 | `20261129000000_vibe_results.sql` | Vibe quiz result kept on the profile: the top vibe (the "archetype") and a runner-up. Nothing else from the quiz is stored. | `public.vibe_results` | 3 | yes |
| 24 | `20261130000000_live_timer.sql` | "Live for 1 hour": an optional end time for going live. Ghost mode already exists (presence.ghost). | - | 3 | yes |
| 25 | `20261201000000_event_depth.sql` | Events depth: waitlist when full, check-in with a code (shown as a QR by the host), organizer stats, and official club pages. | - | 14 | yes |
| 26 | `20261202000000_board_depth.sql` | Boards depth: upvotes on notes, and a photo on lost / found posts. | `public.board_votes` | 9 | yes |
| 27 | `20261203000000_verification_id_photo.sql` | Verification depth: ID-card photo checks reviewed by moderators + response-time stats. Idempotent. | `private.verification_photo_views` | 10 | yes |
| 28 | `20261204000000_milestones.sql` | Profile milestones: one private RPC with the counts behind a person's badges. Idempotent. | - | 1 | yes |
| 29 | `20261205000000_campus_feed.sql` | Campus feed: stories (text, 24 h), anonymous moderated confessions (checked before they show, 7 days) and polls (1 / 3 / 7 days). Idempotent. | `public.feed_posts`, `public.feed_votes`, `public.feed_hearts`, `public.feed_reports`, `private.confession_reveals` | 15 | yes |
| 30 | `20261206000000_study_timetable_mentor.sql` | Study rooms (shared focus timer), timetable overlap finder, mentor matching. Idempotent. | `public.study_rooms`, `public.study_room_members`, `public.timetable_slots`, `public.timetable_settings` | 14 | yes |
| 31 | `20261207000000_career_boards.sql` | Placement and internship boards: four new board kinds (internship = an opening, referral = a referral or tip, interview = an interview experience, | - | 3 | yes |
| 32 | `20261208000000_multi_campus.sql` | Multi-campus data model. One deployment can hold several colleges; students only ever see students of their own campus. | `public.campuses` | 8 | yes |
| 33 | `20261209000000_monitoring.sql` | Error monitoring and an aggregate analytics dashboard for moderators. Idempotent. | `private.client_errors` | 5 | yes |
| 34 | `20261210000000_club_announcements.sql` | Club announcements: the owner or a moderator of an OFFICIAL circle can post a short notice for members (optionally pinned). | `public.club_announcements` | 5 | yes |
| 35 | `20261211000000_report_message.sql` | Report a single 1:1 chat message. Thin wrapper over report_user: the quoted text goes into the report | - | 1 | yes |
| 36 | `20261212000000_announce_feed.sql` | Latest club notices across the official clubs I belong to (dashboard card). Additive; reads club_announcements only. | - | 1 | yes |
| 37 | `20261213000000_fk_indexes.sql` | Indexes for two foreign-key columns that had none: deleting a profile cascades through them and would scan the whole table. | - | 0 | yes |
| 38 | `20261214000000_feedback.sql` | In-app feedback: any active member can send a bug, idea or other note (5-500 chars, 5 a day). Moderators read and close them. | `public.app_feedback` | 5 | yes |
| 39 | `20261215000000_admin_scope.sql` | Per-campus admin scope, part A (docs/design/ADMIN_SCOPE_PLAN.md). admins.campus_id null = super admin, so existing moderators are unchanged. | - | 3 | yes |
| 40 | `20261216000000_admin_scope_people.sql` | Per-campus admin scope, part B: reports, appeals and verification are limited to the moderator's campus. Signatures unchanged. | - | 9 | yes |
| 41 | `20261217000000_admin_scope_content.sql` | Per-campus admin scope, part C: content queues are limited to the moderator's campus (author, owner or host; reporter too). | - | 16 | yes |
| 42 | `20261218000000_admin_scope_overrides.sql` | Per-campus admin scope, parts D and E. D: a moderator's override on content and media applies only to their own campus. | - | 8 | yes |
| 43 | `20261219000000_restricted_guards.sql` | Suspended, banned and not-yet-onboarded accounts could still read chats and chat photos and run host actions (T-133). | - | 14 | yes |
| 44 | `20261220000000_feed_switch.sql` | The anonymous feed is off until the owner turns it on (D-108): | - | 5 | yes |
| 45 | `20261221000000_report_alert.sql` | Moderators get a push when a person is reported (KR3.1). No names or reason in the message. | - | 1 | yes |
| 46 | `20261222000000_year_limit.sql` | The app offers study years 1 to 5; the database still accepted 6 (F-04). | - | 1 | yes |
| 47 | `20261223000000_photo_report_only.sql` | US-CHT-1: a moderator may open a chat photo only to judge a report. Until now any moderator in scope could open any | - | 1 | yes |
| 48 | `20261224000000_export_complete.sql` | "Download my data" left out feed hearts, feed reports you filed, study rooms and circles you were removed from. | - | 1 | yes |
| 49 | `20261225000000_review_fixes.sql` | Fixes from the review of 20261219-24: reads a suspended account still had, reported photos lost on block and not visible | `private.report_photos` | 13 | yes |
| 50 | `20261226000000_campus_isolation.sql` | P1 privacy (D-109): two listings ignored the campus boundary that private.is_blocked_pair() enforces everywhere else. | - | 2 | yes |
| 51 | `20261227000000_campus_time.sql` | Moderator "per day" figures follow the campus clock. The database runs on UTC, so activity between | - | 0 | yes |
| 52 | `20261228000000_review_fixes_2.sql` | Review fixes, second round: expired live timer stays expired, a moderator's own report does not unlock a confession author, | - | 6 | yes |
| 53 | `20261229000000_admin_history_order.sql` | Moderator history tabs: newest decision first, so past the row cap it is the oldest history that drops off. | - | 2 | yes |
| 54 | `20261229000100_running_event_edit.sql` | A host can change the venue or details of an event that started over an hour ago without moving its start. Idempotent. | - | 1 | yes |
| 55 | `20261229000200_past_meet_edit.sql` | Once a meet-up had passed, no other circle detail could be saved without clearing it. Idempotent. | - | 1 | yes |
| 56 | `20261229000300_report_decided_once.sql` | A second moderator with a stale list could dismiss a report that had already led to a ban. Idempotent. | - | 1 | yes |
