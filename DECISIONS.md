# Decisions made, and what you must do

## Decisions
- **Kept React 19** (spec says 18); everything used works on both.
- **System colours for fills, AA-safe variants for text.** `#007AFF` is used for pins, rings and focus; text and filled-button blue is `#0066D6` (light) because white on `#007AFF` is only 4.0:1. Dark text blue is `#409CFF`. Secondary label colour is darker than Apple's 60 % alpha, which measures about 3.4:1.
- **Map tiles are OpenStreetMap** with a CSS filter (muted in light, inverted in dark) instead of a second tile host (CARTO).
- **Clustering is hand-written** (greedy pixel distance, below zoom 17) rather than adding a plugin. Me and the selected person are never clustered. At phone size the first view is zoom 16, so people start as clusters.
- **Bottom-sheet detents are fractions of the map area** (the area above the tab bar), not the whole viewport.
- **Avatar colours** are AA-contrast system-colour gradients picked from a name hash (the spec's 100 -> 85 % lightness shift would fail contrast with white initials).
- **Glass drops blur during map movement** for frame rate.
- Toasts auto-dismiss at 3 s (errors 5 s) and can be swiped up.
- The `Layers` control holds the campus-boundary toggle and a People list (the screen-reader alternative; a hidden list is always present).

## You must do
- Real student email domain (placeholder `college.edu`) and USN pattern check.
- Verify the campus centre and radius (12.825089, 77.515091, 300 m, unverified).
- Create a Supabase project, run the migration, set `.env` (`.env.example`), and rehearse once.
- Legal review and a contact email; decide default map visibility.

## Audit remediation decisions (2026-11-10 audit, Group 1 - 2026-11-11)

- **Ban evasion (Sa-01)**: a `before delete` trigger on `auth.users` stores a keyed hash of the USN of any banned / actively suspended user in `private.banned_usn`, plus minimal report evidence (`private.report_evidence`: reason text + date, no reporter identity, no name / e-mail / messages / location) for `report_evidence_retention_days` (365, proposal for counsel). Sign-up fails with the deliberately generic `signup_not_allowed`. Permanent-ban fingerprints are kept while the ban stands. Tombstones are removed by `private.prune_expired()` (suspensions at expiry, evidence at retention). To lift a ban for someone who already deleted their account: `delete from private.banned_usn where usn_hash = private.usn_hash('<USN>');`.
- **Restricted users (Sa-04)**: banned / suspended users cannot edit their profile, file reports, read contact details, upload photos, search, go live or message. They **can** still delete their account, unconnect, block, cancel, stop sharing and go Ghost (privacy / safety actions); deletion is allowed because refusing erasure is a legal risk and the fingerprint stops a return.
- **USN verification (S-04)**: default `roster`. Rationale: the audit finding is that a USN is only self-declared; a roster (optionally paired with the student's college e-mail) is the only option that works without knowing the mail format and stops impersonation. Alternatives are `mailbox` and `self_declared`. Trade-off: launch needs the registrar's list.
- **No anonymous USN oracle (S-03)**: `usn_available` is not callable by anon; the sign-up page no longer pre-checks. GoTrue hides trigger errors, so every sign-up rejection shows one generic message (also avoids revealing who is banned or on the roster).
- **Avatars (S-02, S-06, S-07)**: the server only accepts `<avatar_url_prefix><uid>/<file>`; the client renders only that prefix (blob:/data: previews in demo mode). The bucket stays public so URLs work, but listing needs sign-in and is limited to your own folder. Replaced / removed / account-deleted files go into a purge queue processed by the `purge-storage` Edge Function (service role). **NOT VERIFIED** until deployed.
- **Location (P-01)**: coordinates are forced to NULL by a trigger unless the row is live and not ghost; a sweep clears stale rows every 2 minutes when pg_cron is on; reads already ignore rows older than the active window.
- **Release guard (B-01, L-01, L-02, S-08)**: real production builds must carry real domain, campus box (with `VITE_CAMPUS_VERIFIED`), tile provider, operator / region / contact / grievance officer. The server refuses all sign-ups while its domain list is empty or malformed.
- **Touch targets (A-01)**: `.hit44` now grows the hit area to a true 44 x 44 px; the sign-up checkbox gets a 44 px wrapper inside its label; `e2e/targets.spec.ts` enforces 44 px for the two flagged controls and 24 px for every control on the main screens.
- **Legal (L-01)**: lawyer-ready draft (data map, retention, processors, transfers, rights, grievance, children) driven by configuration; nothing is hard-coded about the operator. `[Counsel]` marks every legal decision.
- **Interim state**: the "Download my data" button and the other items moved to Group 2 / 3 (`export_my_data`, set-based map query, report de-duplication, chat sanitising) are **not** in the migrations yet; they return with Group 2 / 3 as new numbered migrations.
- **CI** is provided as `.github/workflows/ci.yml`; nothing was pushed anywhere.

## Audit remediation decisions (Group 2 - performance, privacy, abuse, ops)

- **Map query (Pf-01)**: one set-based function (`private.map_rows`) replaces the per-row helper calls; `active_people()` keeps its old shape but is no longer used by the client. A differential test proves old and new return the same people for the same viewer.
- **Map payload (Pf-02)**: the client calls `active_pins(since)`; the server answers with only what changed since the cursor (5 s overlap) and a list of ids that left. It sends a full snapshot when there is no cursor or it is stale, and the client forces one at least every **60 s**, because a visibility, block or sanction change cannot be announced in a delta without leaking it. **Consequence: a change of visibility / block can take up to 60 s to disappear from someone else's map.** Polling is 20 s while active, 60 s after 120 s idle, paused while the tab is hidden. The map no longer subscribes to presence over Realtime. All numbers are config/constants and can be tuned.
- **Default visibility is now 'connections' and strangers see a ~100 m grid (Sa-02)**: only connections (and yourself) see exact positions; everyone else sees 3-decimal coordinates and a minute-rounded "last seen". The raw `presence` table is readable only for your own row and removed from Realtime. **Owner decision:** a new user with no connections sees an almost empty map until they connect or switch to 'everyone'; if you prefer a fuller cold start, set the default back in `profile_private.visibility` and accept the stalking exposure.
- **Stalking (Sa-02/Sa-03)**: reports carry a category (`stalking` sorts first in the moderation queue); one open report per (reporter, reported); the queue shows how many *different people* reported a user. Rate-limited and de-duplicated server side.
- **Directory scraping (P-03)**: search is volatile and budgeted per user per hour (calls and rows), with an offset cap of 300. Limits live in `private.config` (`search_calls_per_hour`, `search_rows_per_hour`, `search_max_offset`) and are tunable without a deploy. This slows scraping; it does not prevent a determined insider with many accounts (every account needs a verified USN).
- **Export (P-02)**: `export_my_data()` returns the caller's own data as JSON (profile, privacy, interests, connections, own messages, own reports, consent record), rate-limited, without the USN hash. Messages you *received* are not in it (they are the sender's data too).
- **Headers (S-01)**: `scripts/csp.mjs` generates the CSP in `vercel.json` from the real env (Supabase host, tile host, error-report host); `npm run csp:check` fails the build when a configured host is not covered; `npm run verify:headers <url>` checks a live deployment. **NOT VERIFIED** until it has been run against a real deploy.
- **Backups (R-01)**: `scripts/backup/*` + a local restore drill with measured evidence. A hosted-Supabase PITR restore drill is an owner action. Deletions come back after a restore (documented in `RUNBOOK.md`).
- **Errors (R-03)**: an optional, scrubbed client error reporter (`VITE_ERROR_REPORT_URL`); off when unset; no personal data, URLs reduced to path, stack frames to file basenames.
- **Tests (T-02, T-03)**: SQL and TypeScript mutation runners in `scripts/mutation/` (results in `docs/audit-evidence/mutation-*.txt`); coverage floors enforced in `vite.config.ts` and CI.

## Audit remediation decisions (Group 3 - abuse edge cases, retention, ops, docs)

- **Request limiter (R-04/C-01)**: counted under a per-sender advisory lock; **R-02**: sending to an account that vanished answers `unavailable` (a share-lock on the receiver row, plus a caught foreign-key error).
- **Chat retention (P-05)**: built (`chat_retention_days`, pruned daily by `prune_expired`). **The 365-day default is a proposal**; owner and counsel set the real period (`null` keeps messages until account deletion).
- **Text hygiene (Sa-06)**: control, bidi-override, zero-width and similar characters are removed on the server (`private.clean_text`) and by a client twin before send; names also lose line breaks.
- **Teleport check (Sa-05)**: a jump of more than 150 m at more than 20 m/s marks the position unverified for 10 minutes; only connections see it. Limits are config keys.
- **Seed guard (S-09)**: `seed.sql` refuses to run unless `vl.allow_seed='yes'`.
- **Accepted risk (S-10)**: 15 dev-only advisories; see `docs/SECURITY_ACCEPTED_RISKS.md`. Shipped code: 0.
- **Touch targets (A-02/U-01)**: map pins and controls have a 44 px hit area; secondary actions moved into an overflow menu; an e2e test enforces the floor.
- **Health (D-02)**: `public.health()`, `scripts/ops/healthcheck.mjs`, a 15-minute workflow; alert routing to a phone is an owner step.
- **Licences (L-03)**: `THIRD_PARTY_NOTICES.md` generated and checked in CI; `LICENSE` is a **placeholder** until the owner chooses a licence (package stays UNLICENSED).
- **Dependabot (D-04)** configured, grouped, weekly; nothing auto-merges.
- **Written, not decided, by me**: minors (`docs/legal/MINORS_DECISION.md`), region (`DATA_REGION.md`), DPIA draft, moderation staffing/SLA, on-call, incident response, deploy flow, cost model (no prices), Android test plan. Each lists the owner's inputs.
- **Not done on purpose**: no `deploy.yml` (needs owner-held secrets and a protected environment), no git actions of any kind.

## Feature decisions (P1 - interest circles)

- **What**: small student groups around one of 12 fixed topics, each with an optional next meet-up (time + short note). Not a feed, not chat: no posts, no public comments.
- **Privacy**: member lists are visible to members only; block pairs and suspended users are left out; a circle whose owner blocked you (or you them) is invisible and joining answers `unavailable`.
- **Limits** (server-enforced): 3 owned, 20 joined, 300 members, 3 creates per day, 60 actions per hour; names 2-40, description 280, meet note 120; meet-up from 1 h ago to 90 days ahead.
- **Safety**: removal can ban; owner leaving hands ownership to the oldest moderator, else oldest member; an empty circle is deleted; reports go to an admin queue where a circle can be hidden (invisible even to members), restored or dismissed; sanctioned users can still leave.
- **Not built on purpose**: public discovery by location, group chat, invites by phone number. Group chat would need its own moderation and retention decision.

## Feature decisions (P2 - vibe match)

- **What**: `suggested_people` ranks other students by what you share: interests (3 each, max 5), vibes (2, max 3), active circles you are both in (4 each, max 3 named), mutual connections (3, max 3), same year (+1), and a cross-branch nudge (+2 when branches differ and you share an interest or vibe). Ties are shuffled once a day so the list is stable within a day and fresh the next.
- **Qualifies only if something is actually shared**; same year or branch alone never does. Self, blocked pairs, suspended or banned people, and anyone you already have any connection row with (including declined) are never shown.
- **Why chips**: the server returns the facts behind the rank (shared interests, vibes, circle names, a mutual count); the app turns them into short reasons. Everything shown is already visible to you: public profile fields, a circle you are both in, a number only.
- **Nothing new is stored.** "Not now" is remembered on this device only (200 most recent), not on the server.
- **Anti-scraping**: 20 rows per call, offset 40 max (60 deep), 120 calls an hour; suspended users are refused.
- **Not built on purpose**: no opaque "compatibility %" and no ranking by gender, age or looks; no machine-learning model (nothing to explain, nothing to audit).

## Feature decisions (P3 - team-ups)

- **What**: "looking for N people" posts, kind `study` or `project`, title 4-80, details 400, optional subject, 1-9 places, up for 7/14/30 days. Others tap "I'm in" with an optional 200-char note; the author accepts or declines. Lives under the Circles tab ("Circles | Team-ups").
- **Privacy**: answers and notes are visible to the author only; the accepted team (author + accepted people) can see each other; nobody else can. Blocked pairs and suspended people never see or appear in a post's lists. Teammates connect through the normal Connect flow; no automatic connections or chat.
- **Limits** (server constants, not config keys): 3 open posts, 5 posts/day, 20 answers/day, 10 pending answers, 60 author actions/hour. A declined answer cannot be repeated; a withdrawn one can.
- **Lifecycle**: open <-> filled follows accepted count; author can close/reopen (until expiry); expired posts vanish for others and are deleted 30 days after they end (`prune_expired`); resolved reports follow `report_evidence_retention_days`.
- **Moderation**: reports go to the admin queue (Team-ups tab): hide (invisible even to the author), restore, dismiss.
- **Not built on purpose**: no audience filters by branch/year/gender, no group chat, no contact details in posts.

## Feature decisions (P4 - campus events)

- **What**: any student posts an event (title 4-80, category, start within 90 days, optional end up to 12 h long, free-text venue up to 80, details 400, optional capacity 2-1000). Others mark **going** (capacity-checked) or **interested** (never capped). Lives under the Circles tab ("Circles | Team-ups | Events").
- **Privacy**: no attendee list for anyone. Everyone sees counts; each viewer also sees which of their OWN accepted connections are going (up to 3 first names). The host sees counts only. So RSVP "going" is visible to your connections; the UI says so. "Interested" is never shown by name. No location is stored: the venue is words.
- **Visibility**: upcoming and live events for signed-in students except blocked pairs, sanctioned hosts, hidden events. Cancelled events stay visible, marked, to people who RSVPed until the end time; the host always sees their own (not hidden) events.
- **Limits** (server constants in `private.event_limit()`, no config keys): 3 upcoming hosted events, 5 creates/day, 60 actions/hour. Capacity can never drop below the people already going.
- **Lifecycle**: host can edit, cancel and bring back until the event ends; ended events are deleted 30 days after they end (`prune_expired`); resolved reports follow `report_evidence_retention_days`.
- **Moderation**: reports go to the admin queue (Events tab): hide (invisible even to the host), restore, dismiss.
- **Not built on purpose**: no event chat, no reminders or push (in-app only), no ticketing or payments, no recurring events, no map pins.

## Feature decisions (P5 - map areas)

- **Clustering** was already in place (pixel-distance clusters below zoom 17; me and the selected person never cluster). Not changed.
- **Busy areas**: Layers menu -> "Busy areas" lists named areas with how many people are in each, busiest first, and "Area counts on map" draws a dashed box and a label per area. Tapping an area zooms to it.
- **Privacy by construction**: counts are computed on the device from the pins the server already returned (ghost mode, visibility, blocks and the 3-minute activity window already applied). Nothing new is sent or stored, so the counts can never reveal more than the map. My own pin is not counted. Filters apply to the counts.
- **Areas**: `VITE_CAMPUS_ZONES` (JSON, max 20, names 2-24 characters) lets the owner name real buildings. Invalid entries are dropped. With none configured, a 3 x 3 compass grid over the campus box is used (no invented building names or coordinates). Owner action: supply real areas.
- **Not built on purpose**: no history or heatmap over time (would need stored location trails), no per-area push alerts.

## Feature decisions (P6 - trust and small features)

- **Report outcomes** (`my_report_outcomes`): after you report a person, circle, team-up post or event, Profile -> "My reports" shows open / reviewed, no action / reviewed, action taken. Never which sanction, never the moderator's note, never anyone else's report. A restored circle, post or event reads as "no action". Chosen so reporters are not left guessing, without handing retaliation material to anyone.
- **Mutual connections** (`mutual_connections`): on a profile, "N mutual connections: Fay, Gus and Al". Only accepted connections of both people; anyone blocked with either side, or sanctioned, is left out; nothing for yourself, a blocked pair or a restricted person; 300 lookups/hour. Effect to be aware of: a person's connection to someone you also know becomes visible to you (the usual "mutual friends" behaviour). Listed in the privacy policy; counsel to confirm.
- **Trust badges** (client only): "New this month" / "Member since Mon YYYY" and "Profile filled in", from fields the profile already shows. No "verified" badge: the app does not store a verification fact beyond the campus email rule, so it claims nothing more.
- **Icebreakers** (client only): three opening lines in an empty chat, built from shared interests and vibes, then generic ones. Tapping fills the box; nothing is sent automatically.
- **Quiet hours** (client only, this device): mutes the in-app pop-ups for requests, accepts and messages inside a daily window (crossing midnight works). Lists, unread counts and badges keep updating. Not synced between devices on purpose (no new server data).

## Feature decisions (P7 - weekly digest and join poster)

- **Weekly digest** ("Your week" card on the dashboard): once per ISO week (Monday start) it lists what is waiting or coming up: requests waiting, unread messages, new connections this week, events you are going to in the next 7 days (with friends going), and answers on your team-up posts. Built on the device from data the app already loads. Dismiss it and it stays away until next week (the flag is device-local, per user). It never shows when there is nothing to say. In-app only: no email, no push, nothing stored on the server.
- **Join poster** (`/join`, public): a QR code for the sign-up page of this deployment, with three plain steps and Print / Copy / Sign up buttons. The code is drawn on the device (`qrcode-generator`, MIT, loaded only on this page) and holds the app address only: no tracking id, no referral code, nothing recorded about who scans.
- **Invite friends** (Profile): share or copy the sign-up link, or open the poster. Only students with a college email can actually join, and the page says so.
- **Not built on purpose**: referral rewards or leaderboards (they would need tracking), email digests, per-orientation campaign codes.

## Feature decisions (P8 - boards, mentoring and reactions)

- **Boards** (under the Circles tab): short posts that expire (default 7 days, up to 30): lost, found, offering a ride, need a ride, notes to share, mentor offer, looking for a mentor. There is **no reply box and no phone or e-mail field**: people reach the author through their profile and the normal Connect flow, so blocks, ghost mode and rate limits keep applying. Open-post cap 3, 5 posts a day, 60 actions an hour, constants in `private.board_limit()`.
- **Rides**: the composer shows a safety note (meet in a public place on campus, tell a friend, no phone numbers in posts). The app does not match riders, track vehicles or store routes. [Counsel: confirm the wording and whether a ride-sharing disclaimer is needed.]
- **Mentoring**: a mentor offer needs the author to be in year 3 or above (checked in SQL); asking for a mentor is open to everyone. Subjects are free text up to 30 characters. No ratings or reviews.
- **Moderation**: report, hide and restore work like circles, team-ups and events (a fourth queue in the admin page). Hidden posts disappear for everyone, including the author.
- **Message reactions**: five fixed reactions (like, love, haha, wow, thanks), one per person per message, only between connected, unblocked people; tap a message to react, tap your own reaction to remove it. They are stored by key (not emoji text) and go with the message. 120 reactions an hour.
- **Not built on purpose**: public replies, payments or fares, rider matching, free-text reactions, read receipts for reactions.

## Feature decisions (admin scope, drafts)
- ADR-21: `private.admins.campus_id` (null = super admin) scopes every admin function by the subject's campus; out of scope looks like not found. Existing moderators are unchanged.
- ADR-22: stories, poll questions and feedback may be kept in sessionStorage; confessions never are.
