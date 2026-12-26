# Database reference

> Generated from supabase/migrations/*.sql by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

55 tables. RLS is enabled on every table in `public`; tables with no policy are reachable only through SECURITY DEFINER functions.

## `private.admins`

Created in `20260101000000_init.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `user_id uuid primary key references auth.users (id) on delete cascade` |
| `campus_id uuid references public.campuses (id)  -- added in 20261215000000_admin_scope.sql` |

## `private.api_log`

Created in `20261112000100_g2_privacy_abuse.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         bigint generated always as identity primary key` |
| `user_id    uuid not null references auth.users (id) on delete cascade` |
| `kind       text not null` |
| `units      int  not null default 1` |
| `created_at timestamptz not null default now()` |

## `private.appeals`

Created in `20261125000000_group_chat_safety.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id            uuid primary key default gen_random_uuid()` |
| `user_id       uuid not null references auth.users (id) on delete cascade` |
| `message       text not null check (char_length(trim(message)) between 10 and 1000)` |
| `status        text not null default 'pending' check (status in ('pending', 'upheld', 'reversed'))` |
| `created_at    timestamptz not null default now()` |
| `decided_by    uuid` |
| `decided_at    timestamptz` |
| `decision_note text check (decision_note is null or char_length(decision_note) <= 300)` |

## `private.banned_usn`

Created in `20261111000000_g1_sanctions_signup.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `usn_hash   text primary key` |
| `until      timestamptz,                       -- null = permanent` |
| `reason     text check (reason is null or char_length(reason) <= 500)` |
| `created_at timestamptz not null default now()` |

## `private.client_errors`

Created in `20261209000000_monitoring.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `day         date not null default current_date` |
| `fingerprint text not null` |
| `kind        text not null check (kind in ('render', 'error', 'unhandledrejection'))` |
| `name        text not null` |
| `message     text not null` |
| `route       text not null` |
| `release     text not null` |
| `components  text[] not null default '{}'` |
| `total       int not null default 1` |
| `first_seen  timestamptz not null default now()` |
| `last_seen   timestamptz not null default now()` |

## `private.confession_reveals`

Created in `20261205000000_campus_feed.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id       bigserial primary key` |
| `post_id  uuid not null` |
| `admin_id uuid not null` |
| `note     text not null` |
| `at       timestamptz not null default now()` |

## `private.config`

Created in `20260101000000_init.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `key   text primary key` |
| `value jsonb not null` |

## `private.device_tokens`

Created in `20261125000000_group_chat_safety.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `user_id    uuid not null references auth.users (id) on delete cascade` |
| `token      text not null check (char_length(token) between 20 and 4096)` |
| `platform   text not null check (platform in ('android', 'ios'))` |
| `updated_at timestamptz not null default now()` |

## `private.push_outbox`

Created in `20261125000000_group_chat_safety.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         bigint generated always as identity primary key` |
| `user_id    uuid not null references auth.users (id) on delete cascade` |
| `title      text not null` |
| `body       text not null` |
| `url        text not null default '/inbox'` |
| `created_at timestamptz not null default now()` |
| `attempts   int not null default 0` |
| `sent_at    timestamptz` |

## `private.report_evidence`

Created in `20261111000000_g1_sanctions_signup.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `usn_hash    text not null` |
| `report_id   uuid not null unique,             -- original report id (no reporter identity is kept)` |
| `reason      text not null` |
| `reported_at timestamptz not null` |
| `retain_until timestamptz not null` |

## `private.report_photos`

Created in `20261225000000_review_fixes.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `report_id uuid not null references public.reports (id) on delete cascade` |
| `path      text not null` |
| `held_at   timestamptz not null default now()` |
| `note      text check (note is null or char_length(note) <= 500),   -- what was said when this photo joined an open report` |

## `private.request_log`

Created in `20260101000000_init.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `id         bigint generated always as identity primary key` |
| `user_id    uuid not null references auth.users (id) on delete cascade` |
| `created_at timestamptz not null default now()` |

## `private.sanctions`

Created in `20260101000000_init.sql`. RLS: n/a (private schema, not API-exposed). Policies: none (RPC-only).

| Column definition |
|---|
| `user_id    uuid primary key references auth.users (id) on delete cascade` |
| `status     text not null check (status in ('warned', 'suspended', 'banned'))` |
| `until      timestamptz` |
| `note       text check (note is null or char_length(note) <= 500)` |
| `created_at timestamptz not null default now()` |

## `private.storage_purge`

Created in `20261111000100_g1_privacy_storage.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id           bigserial primary key` |
| `bucket       text not null default 'avatars'` |
| `path         text not null` |
| `reason       text not null` |
| `queued_at    timestamptz not null default now()` |
| `attempts     int  not null default 0` |
| `processed_at timestamptz` |

## `private.usn_roster`

Created in `20261111000000_g1_sanctions_signup.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `usn_hash    text primary key` |
| `email_hash  text` |
| `batch       text` |
| `imported_at timestamptz not null default now()` |

## `private.verification_photo_views`

Created in `20261203000000_verification_id_photo.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         bigserial primary key` |
| `request_id uuid not null references private.verification_requests (id) on delete cascade` |
| `admin_id   uuid not null` |
| `viewed_at  timestamptz not null default now()` |

## `private.verification_requests`

Created in `20261123000000_verification.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id            uuid primary key default gen_random_uuid()` |
| `user_id       uuid not null references auth.users (id) on delete cascade` |
| `method        text not null check (method in ('no_college_email', 'no_usn', 'other'))` |
| `note          text not null default '' check (char_length(note) <= 200)` |
| `status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected'))` |
| `created_at    timestamptz not null default now()` |
| `decided_by    uuid` |
| `decided_at    timestamptz` |
| `decision_note text check (decision_note is null or char_length(decision_note) <= 200)` |
| `id_photo_path text  -- added in 20261203000000_verification_id_photo.sql` |

## `public.app_feedback`

Created in `20261214000000_feedback.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `kind       text not null check (kind in ('bug', 'idea', 'other'))` |
| `body       text not null check (char_length(body) between 5 and 500)` |
| `page       text check (page is null or char_length(page) <= 60)` |
| `status     text not null default 'new' check (status in ('new', 'done'))` |
| `created_at timestamptz not null default now()` |
| `closed_at  timestamptz` |

## `public.blocks`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: blocks_select (select).

| Column definition |
|---|
| `blocker_id uuid not null references public.profiles (id) on delete cascade` |
| `blocked_id uuid not null references public.profiles (id) on delete cascade` |
| `created_at timestamptz not null default now()` |

## `public.board_posts`

Created in `20261119000000_p8_boards_reactions.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `author_id  uuid not null references public.profiles (id) on delete cascade` |
| `kind       text not null check (kind in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask'))` |
| `title      text not null check (char_length(title) between 4 and 80)` |
| `details    text not null default '' check (char_length(details) <= 400)` |
| `place      text not null default '' check (char_length(place) <= 40)` |
| `subject    text not null default '' check (char_length(subject) <= 30)` |
| `when_at    timestamptz` |
| `status     text not null default 'open' check (status in ('open', 'closed', 'hidden'))` |
| `expires_at timestamptz not null` |
| `created_at timestamptz not null default now()` |
| `updated_at timestamptz not null default now()` |
| `image_path text  -- added in 20261202000000_board_depth.sql` |

## `public.board_reports`

Created in `20261119000000_p8_boards_reactions.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `post_id     uuid not null references public.board_posts (id) on delete cascade` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(trim(reason)) between 3 and 500)` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid references auth.users (id) on delete set null` |
| `resolved_at timestamptz` |
| `created_at  timestamptz not null default now()` |

## `public.board_votes`

Created in `20261202000000_board_depth.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `post_id    uuid not null references public.board_posts (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `created_at timestamptz not null default now()` |

## `public.campuses`

Created in `20261208000000_multi_campus.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id            uuid primary key default gen_random_uuid()` |
| `slug          text not null unique check (slug ~ '^[a-z0-9-]{2,30}$')` |
| `name          text not null check (char_length(name) between 2 and 80)` |
| `email_domains text[] check (email_domains is null or (cardinality(email_domains) between 1 and 10))` |
| `bounds        jsonb` |
| `active        boolean not null default true` |
| `created_at    timestamptz not null default now()` |

## `public.circle_bans`

Created in `20261114000000_p1_circles.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `circle_id uuid not null references public.circles (id) on delete cascade` |
| `user_id   uuid not null references public.profiles (id) on delete cascade` |
| `banned_by uuid references public.profiles (id) on delete set null` |
| `created_at timestamptz not null default now()` |

## `public.circle_members`

Created in `20261114000000_p1_circles.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `circle_id uuid not null references public.circles (id) on delete cascade` |
| `user_id   uuid not null references public.profiles (id) on delete cascade` |
| `role      text not null default 'member' check (role in ('owner', 'mod', 'member'))` |
| `joined_at timestamptz not null default now()` |

## `public.circle_reports`

Created in `20261114000000_p1_circles.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `circle_id   uuid not null references public.circles (id) on delete cascade` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(trim(reason)) between 3 and 500)` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid references auth.users (id) on delete set null` |
| `resolved_at timestamptz` |
| `created_at  timestamptz not null default now()` |

## `public.circles`

Created in `20261114000000_p1_circles.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id           uuid primary key default gen_random_uuid()` |
| `name         text not null check (char_length(name) between 2 and 40)` |
| `description  text not null default '' check (char_length(description) <= 280)` |
| `topic        text not null default 'other' check (topic in` |
| `('academics', 'tech', 'sports', 'arts', 'music', 'gaming', 'food', 'outdoors', 'social', 'wellness', 'career', 'other'))` |
| `created_by   uuid references public.profiles (id) on delete set null` |
| `status       text not null default 'active' check (status in ('active', 'hidden'))` |
| `meet_at      timestamptz` |
| `meet_note    text check (meet_note is null or char_length(meet_note) <= 120)` |
| `member_count int  not null default 0 check (member_count >= 0)` |
| `created_at   timestamptz not null default now()` |
| `updated_at   timestamptz not null default now()` |
| `official boolean not null default false  -- added in 20261201000000_event_depth.sql` |

## `public.club_announcements`

Created in `20261210000000_club_announcements.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `circle_id  uuid not null references public.circles (id) on delete cascade` |
| `author_id  uuid not null references public.profiles (id) on delete cascade` |
| `body       text not null check (char_length(body) between 3 and 280)` |
| `pinned     boolean not null default false` |
| `created_at timestamptz not null default now()` |
| `expires_at timestamptz not null default now() + interval '14 days'` |

## `public.connections`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: connections_select (select).

| Column definition |
|---|
| `id           uuid primary key default gen_random_uuid()` |
| `requester_id uuid not null references public.profiles (id) on delete cascade` |
| `receiver_id  uuid not null references public.profiles (id) on delete cascade` |
| `status       text not null default 'pending' check (status in ('pending', 'accepted', 'declined'))` |
| `created_at   timestamptz not null default now()` |
| `updated_at   timestamptz not null default now()` |

## `public.event_reports`

Created in `20261117000000_p4_events.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `event_id    uuid not null references public.events (id) on delete cascade` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(trim(reason)) between 3 and 500)` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid references auth.users (id) on delete set null` |
| `resolved_at timestamptz` |
| `created_at  timestamptz not null default now()` |

## `public.event_rsvps`

Created in `20261117000000_p4_events.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `event_id   uuid not null references public.events (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `status     text not null check (status in ('going', 'interested'))` |
| `created_at timestamptz not null default now()` |
| `checked_in_at timestamptz  -- added in 20261201000000_event_depth.sql` |

## `public.events`

Created in `20261117000000_p4_events.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `host_id     uuid not null references public.profiles (id) on delete cascade` |
| `title       text not null check (char_length(title) between 4 and 80)` |
| `description text not null default '' check (char_length(description) <= 400)` |
| `category    text not null check (category in ('academic', 'cultural', 'sports', 'tech', 'club', 'social', 'other'))` |
| `venue       text not null default '' check (char_length(venue) <= 80)` |
| `starts_at   timestamptz not null` |
| `ends_at     timestamptz check (ends_at is null or ends_at > starts_at)` |
| `capacity    int check (capacity is null or capacity between 2 and 1000)` |
| `status      text not null default 'active' check (status in ('active', 'cancelled', 'hidden'))` |
| `created_at  timestamptz not null default now()` |
| `updated_at  timestamptz not null default now()` |
| `checkin_code text  -- added in 20261201000000_event_depth.sql` |
| `circle_id uuid references public.circles (id) on delete set null  -- added in 20261201000000_event_depth.sql` |

## `public.feed_hearts`

Created in `20261205000000_campus_feed.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `post_id    uuid not null references public.feed_posts (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `created_at timestamptz not null default now()` |

## `public.feed_posts`

Created in `20261205000000_campus_feed.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `kind        text not null check (kind in ('story', 'confession', 'poll'))` |
| `author_id   uuid not null references public.profiles (id) on delete cascade` |
| `body        text not null check (char_length(body) between 1 and 400)` |
| `options     text[]` |
| `mood        text check (mood is null or mood in ('sunrise', 'ocean', 'forest', 'grape', 'ember', 'slate'))` |
| `status      text not null default 'active' check (status in ('pending', 'active', 'rejected', 'hidden', 'removed'))` |
| `created_at  timestamptz not null default now()` |
| `expires_at  timestamptz not null` |
| `decided_by  uuid` |
| `decided_at  timestamptz` |
| `decision_note text check (decision_note is null or char_length(decision_note) <= 300)` |

## `public.feed_reports`

Created in `20261205000000_campus_feed.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `post_id     uuid not null references public.feed_posts (id) on delete cascade` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(reason) between 3 and 300)` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid` |
| `resolved_at timestamptz` |
| `created_at  timestamptz not null default now()` |

## `public.feed_votes`

Created in `20261205000000_campus_feed.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `post_id    uuid not null references public.feed_posts (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `option     smallint not null check (option between 0 and 3)` |
| `created_at timestamptz not null default now()` |

## `public.group_messages`

Created in `20261125000000_group_chat_safety.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `scope      text not null check (scope in ('circle', 'event', 'teamup'))` |
| `scope_id   uuid not null` |
| `sender_id  uuid not null references public.profiles (id) on delete cascade` |
| `body       text not null check (char_length(trim(body)) between 1 and 1000)` |
| `created_at timestamptz not null default now()` |
| `deleted_at timestamptz` |
| `image_path text  -- added in 20261127000000_photo_messages.sql` |

## `public.group_reads`

Created in `20261126000000_group_chat_depth.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `user_id uuid not null references public.profiles (id) on delete cascade` |
| `scope text not null check (scope in ('circle', 'event', 'teamup'))` |
| `scope_id uuid not null` |
| `last_read_at timestamptz not null default now()` |
| `notify boolean not null default true` |

## `public.group_signals`

Created in `20261126000000_group_chat_depth.sql`. RLS: enabled. Policies: group_signals_member (select).

| Column definition |
|---|
| `scope text not null check (scope in ('circle', 'event', 'teamup'))` |
| `scope_id uuid not null` |
| `last_at timestamptz not null default now()` |

## `public.message_reactions`

Created in `20261119000000_p8_boards_reactions.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `message_id uuid not null references public.messages (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `reaction   text not null check (reaction in ('like', 'love', 'laugh', 'wow', 'thanks'))` |
| `created_at timestamptz not null default now()` |

## `public.messages`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: messages_select (select).

| Column definition |
|---|
| `id            uuid primary key default gen_random_uuid()` |
| `connection_id uuid not null references public.connections (id) on delete cascade` |
| `sender_id     uuid not null references public.profiles (id) on delete cascade` |
| `body          text not null check (char_length(trim(body)) between 1 and 1000)` |
| `created_at    timestamptz not null default now()` |
| `read_at       timestamptz` |
| `image_path text  -- added in 20261127000000_photo_messages.sql` |

## `public.mutes`

Created in `20261125000000_group_chat_safety.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `muter_id   uuid not null references public.profiles (id) on delete cascade` |
| `muted_id   uuid not null references public.profiles (id) on delete cascade` |
| `created_at timestamptz not null default now()` |

## `public.presence`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: presence_select (select), presence_select (select).

| Column definition |
|---|
| `user_id   uuid primary key references public.profiles (id) on delete cascade` |
| `lat       double precision` |
| `lng       double precision` |
| `is_live   boolean not null default false` |
| `ghost     boolean not null default false` |
| `last_seen timestamptz not null default now()` |
| `changed_at timestamptz not null default now()  -- added in 20261112000000_g2_performance.sql` |
| `unverified_until timestamptz  -- added in 20261113000000_g3_abuse_retention.sql` |
| `live_until timestamptz  -- added in 20261130000000_live_timer.sql` |

## `public.profile_private`

Created in `20260101000000_init.sql`. RLS: enabled. Policies: profile_private_select (select), profile_private_update (update).

| Column definition |
|---|
| `user_id             uuid primary key references public.profiles (id) on delete cascade` |
| `usn                 text not null` |
| `age                 smallint not null check (age between 18 and 60)` |
| `show_age            boolean not null default true` |
| `visibility          text not null default 'everyone' check (visibility in ('everyone', 'connections'))` |
| `terms_accepted_at   timestamptz` |
| `phone               text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$')` |
| `share_email         boolean not null default false` |
| `share_phone         boolean not null default false` |
| `share_usn           boolean not null default false` |
| `location_consent_at timestamptz` |

## `public.profiles`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: profiles_select (select), profiles_update_own (update), profiles_update_own (update).

| Column definition |
|---|
| `id          uuid primary key references auth.users (id) on delete cascade` |
| `full_name   text not null check (char_length(trim(full_name)) between 2 and 80)` |
| `usn_hash    text not null` |
| `branch      text not null check (char_length(branch) between 1 and 60)` |
| `course      text not null check (char_length(course) between 1 and 60)` |
| `year        smallint not null check (year between 1 and 6)` |
| `age         smallint check (age between 18 and 60),   -- DISPLAYED age: null when the user hides it (real age: profile_private.age)` |
| `bio         text not null default '' check (char_length(bio) <= 280)` |
| `avatar_url  text check (avatar_url is null or char_length(avatar_url) <= 500)` |
| `interests   text[] not null default '{}' check (private.text_array_ok(interests, 10, 24))` |
| `vibes       text[] not null default '{}'` |
| `'Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm'` |
| `]::text[])` |
| `is_demo     boolean not null default false` |
| `created_at  timestamptz not null default now()` |
| `updated_at  timestamptz not null default now()` |
| `verification text not null default 'none'   check (verification in ('none', 'listed', 'email', 'moderator'))  -- added in 20261123000000_verification.sql` |
| `campus_id uuid references public.campuses (id)  -- added in 20261208000000_multi_campus.sql` |

## `public.reports`

Created in `20260101000000_init.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reported_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(trim(reason)) between 3 and 500)` |
| `created_at  timestamptz not null default now()` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid references auth.users (id) on delete set null` |
| `resolved_at timestamptz` |
| `category text not null default 'other'  -- added in 20261112000100_g2_privacy_abuse.sql` |

## `public.saved_filters`

Created in `20261128000000_saved_searches.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `name       text not null check (char_length(trim(name)) between 1 and 30)` |
| `filters    jsonb not null check (jsonb_typeof(filters) = 'object' and pg_column_size(filters) < 2048)` |
| `created_at timestamptz not null default now()` |

## `public.study_room_members`

Created in `20261206000000_study_timetable_mentor.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `room_id   uuid not null references public.study_rooms (id) on delete cascade` |
| `user_id   uuid not null references public.profiles (id) on delete cascade` |
| `joined_at timestamptz not null default now()` |

## `public.study_rooms`

Created in `20261206000000_study_timetable_mentor.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id         uuid primary key default gen_random_uuid()` |
| `host_id    uuid not null references public.profiles (id) on delete cascade` |
| `name       text not null check (char_length(name) between 3 and 40)` |
| `subject    text not null default '' check (char_length(subject) <= 30)` |
| `focus_min  smallint not null check (focus_min in (25, 50))` |
| `break_min  smallint not null check (break_min in (5, 10))` |
| `started_at timestamptz not null default now()` |
| `ends_at    timestamptz not null` |
| `status     text not null default 'open' check (status in ('open', 'closed'))` |

## `public.teamup_reports`

Created in `20261116000000_p3_teamups.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id          uuid primary key default gen_random_uuid()` |
| `teamup_id   uuid not null references public.teamups (id) on delete cascade` |
| `reporter_id uuid not null references public.profiles (id) on delete cascade` |
| `reason      text not null check (char_length(trim(reason)) between 3 and 500)` |
| `status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned'))` |
| `action      text` |
| `admin_note  text check (admin_note is null or char_length(admin_note) <= 500)` |
| `resolved_by uuid references auth.users (id) on delete set null` |
| `resolved_at timestamptz` |
| `created_at  timestamptz not null default now()` |

## `public.teamup_responses`

Created in `20261116000000_p3_teamups.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `teamup_id  uuid not null references public.teamups (id) on delete cascade` |
| `user_id    uuid not null references public.profiles (id) on delete cascade` |
| `note       text not null default '' check (char_length(note) <= 200)` |
| `status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn'))` |
| `created_at timestamptz not null default now()` |
| `updated_at timestamptz not null default now()` |

## `public.teamups`

Created in `20261116000000_p3_teamups.sql`. RLS: **check**. Policies: none (RPC-only).

| Column definition |
|---|
| `id             uuid primary key default gen_random_uuid()` |
| `author_id      uuid not null references public.profiles (id) on delete cascade` |
| `kind           text not null check (kind in ('study', 'project'))` |
| `title          text not null check (char_length(title) between 4 and 80)` |
| `details        text not null default '' check (char_length(details) <= 400)` |
| `subject        text not null default '' check (char_length(subject) <= 30)` |
| `slots          int  not null check (slots between 1 and 9)` |
| `accepted_count int  not null default 0 check (accepted_count >= 0)` |
| `status         text not null default 'open' check (status in ('open', 'filled', 'closed', 'hidden'))` |
| `expires_at     timestamptz not null` |
| `created_at     timestamptz not null default now()` |
| `updated_at     timestamptz not null default now()` |

## `public.timetable_settings`

Created in `20261206000000_study_timetable_mentor.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `user_id uuid primary key references public.profiles (id) on delete cascade` |
| `share   boolean not null default false` |

## `public.timetable_slots`

Created in `20261206000000_study_timetable_mentor.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `id        uuid primary key default gen_random_uuid()` |
| `user_id   uuid not null references public.profiles (id) on delete cascade` |
| `day       smallint not null check (day between 0 and 6)` |
| `start_min smallint not null check (start_min between 360 and 1320 and start_min % 5 = 0)` |
| `end_min   smallint not null check (end_min between 360 and 1320 and end_min % 5 = 0)` |

## `public.vibe_results`

Created in `20261129000000_vibe_results.sql`. RLS: enabled. Policies: none (RPC-only).

| Column definition |
|---|
| `user_id    uuid primary key references public.profiles (id) on delete cascade` |
| `top_vibe   text not null check (top_vibe in ('Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm'))` |
| `runner_up  text check (runner_up is null or (runner_up in ('Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm') and runner_up <> top_vibe))` |
| `taken_at   timestamptz not null default now()` |

