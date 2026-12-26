# P9 design notes: meet-up safety share, chat photo sharing, multi-campus

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: What was designed for phase 9, and why?\
Classification: internal\
Source of truth: a proposal; not a statement of what is built; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Status: **design only, not built.** Each item needs an owner or counsel decision first (listed under "Decisions needed"). Nothing here changes the running app. All three would follow the same rules as P1-P8: RPC-only tables, RLS on, `search_path = ''`, ordered idempotent migration plus down script, SQL tests, demo mirror, full gate.

---

## 1. Meet-up safety share

**Status (Nov 2026): the plain-text route is built** (`src/lib/meetup.ts`, `MeetupShare.tsx`, shield button in the chat header). It composes a note with the other student's first name, a place in words and a return time, then hands it to the share sheet or clipboard. Nothing is stored or uploaded, no reminders, 3 notes a day (a browser-side courtesy limit). Still open: counsel's view on naming the other student, a named campus security contact, and whether stored reminders are wanted at all.

**Goal.** Before meeting someone from the app, a student can tell one trusted person, "I am meeting X at Y around Z", and can mark themselves safe afterwards.

**Why it is not built yet.** It touches the most sensitive thing the app can do: it moves a student's plans to a person who may not be a user. It also creates an expectation ("someone is watching out for me") that the operator cannot meet without a real response process.

**Proposed shape (smallest useful version).**
- A "Share this meet-up" action on a chat with a connection. The student writes the place in words (no GPS, no live tracking), picks a time window (30 min to 6 h) and a contact from the contacts they already chose to keep in the app, or copies a plain-text message to send through their own messaging app.
- The plain-text route needs **no server storage at all** and is the recommended first step: the app only composes the message and offers the share sheet (`navigator.share`) or copy.
- A stored version (reminder "Are you safe?" at the end of the window) would be a new table `meetup_shares(id, user_id, other_id, place, starts_at, ends_at, status, created_at)`, RPC-only, auto-deleted 7 days after the window, and the reminder would be in-app only (the product has no push or e-mail by design).

**Risks.**
- False reassurance: an in-app reminder nobody monitors is not a safety service. The wording must say so.
- Disclosure: the message names another student. It must not include their phone, USN or e-mail, only the display name.
- Misuse: a harasser could use it to log targets. Limit to connections, rate-limit (3 a day), never show the other person that a share exists unless counsel says they should be told.

**Decisions needed.** (a) Counsel: is naming the other student in a message the user sends themselves acceptable, and does storing it change the privacy notice. (b) Owner: is there a campus security contact to point to. (c) Owner: plain-text only, or stored reminders.

**Test plan.** Unit tests for message composition (no phone, no USN, name cleaned, length), SQL tests for the table (owner only, expiry, rate limit, blocked pair refused), e2e for the share flow with `navigator.share` stubbed.

---

## 2. Chat photo sharing

**Goal.** Send a photo in a one-to-one chat.

**Why it is not built yet.** Photos in private chat are the highest-risk content a student app can host: unsolicited sexual images, harassment, images of minors, and copyright. The app is 18+ only and has a block/report flow, but there is no image scanning and no way for a moderator to see a private image without breaking the "messages are private" promise.

**Proposed shape if approved.**
- Storage bucket `chat-media`, private, no public URLs; reads through short-lived signed URLs issued by an RPC that checks the two people are still connected and unblocked.
- Upload through the same pipeline as avatars (client re-encodes to JPEG/WebP, strips EXIF including GPS, max 1600 px, max 400 KB) plus a server-side size and type check.
- New column `messages.media_path text null` (body may be empty when media is present); deleting the message, the connection or either account deletes the object (extend the existing `private.storage_purge` queue).
- "Report" on a photo copies that one image into `private.report_evidence` with the normal retention period, so moderators see only what was reported.
- Receiver controls: photos are blurred until tapped; a per-account switch "Accept photos from connections" (default off).
- Rate limit: 10 photos an hour. Free-tier storage budget: with the limits above, 3,000 students at 5 photos a month is about 6 GB a year; the free Storage quota would not cover it, so a retention rule (for example photos deleted after 30 days) is needed.

**Risks.** Abuse imagery, grooming, unwanted sexual images, storage cost, and legal duties to report certain material that depend on the country and on whether the operator "hosts" the content.

**Decisions needed.** (a) Counsel: legal duties for hosting user images, reporting obligations, and the retention period for reported images. (b) Owner: accept the moderation burden, or do not build. (c) Owner: paid storage or a 30-day photo expiry. (d) Owner: whether an automated image-safety scan is required before launch.

**Test plan.** SQL: only the two connected people can get a signed URL; block and unconnect revoke access; the purge queue removes objects. Unit: EXIF/GPS stripping on a fixture image. E2E: send, blur, report, block.

**Recommendation.** Do not build before the closed pilot has run and moderation volume is known.

---

## 3. Multi-campus

> **Update (migration `20261208000000_multi_campus.sql`): the data model is built and tested, no second campus is switched on.** `campuses` table, `profiles.campus_id` (default campus `dsatm`, chosen by e-mail domain when a campus lists it), `private.same_campus()`, and `private.is_blocked_pair()` now also answers true across campuses, which hides every other campus from profiles RLS, search, map, suggestions, circles, team-ups, events, boards, feed, study rooms and chat. `supabase/tests/p25.sql` is the cross-campus matrix. Position checks use the student's own campus bounds. **Still open:** per-campus moderators (admins are global), per-campus USN format, per-campus legal text and data region, and the sign-up domain gate still reads `private.config`. To add a campus: add its domain to `allowed_email_domains`, insert a `campuses` row, run the matrix test. The recommendation below (second project first) stands.

**Goal.** More than one college on one deployment, each with its own students, map bounds and moderators.

**Why it is not built yet.** The whole app is deliberately one campus: the e-mail domain allow-list, campus bounds, zones, the roster check and the "everyone here is from the same college" promise behind the privacy defaults. Adding a second campus changes who can see whom, which is a privacy change, not just a feature.

**What would change.**
- A `campuses` table (id, name, email domains, bounds, zones, roster source) and a `campus_id` on `profiles`. `private.config` keys such as `campus_bounds` and `allowed_email_domains` move per campus.
- Every visibility rule gains "same campus" as a base condition (people, map pins, circles, team-ups, events, boards, suggestions, search). The safest approach is one helper, `private.same_campus(a, b)`, called from `private.is_blocked_pair`-style choke points, plus SQL tests that fail if any list RPC returns a row from another campus.
- Cross-campus features (inter-college events, shared boards) would be opt-in per post and a separate decision.
- Admins and moderators become per-campus (`private.admins` gets a `campus_id`; a super-admin role is a separate owner decision).
- The sign-up trigger picks the campus from the e-mail domain; the USN format check becomes per campus.
- Data region, retention period and legal text may differ per country.

**Risks.** A single missed query leaks students across campuses. Free-tier database limits are shared. Each campus needs its own roster and moderators.

**Decisions needed.** (a) Owner: is a second campus planned, and when. (b) Counsel: does a second college change the controller/processor roles or the notice. (c) Owner: separate Supabase projects per campus (simplest and safest, costs one free project each) or one shared project.

**Recommendation.** If a second campus comes, deploy a **second project with its own config** first. That needs no code change and keeps the privacy promise intact. Build true multi-tenancy only if there are three or more campuses.

**Test plan (if built).** A cross-campus matrix test: for every list/get RPC, a user from campus B must see zero rows from campus A and get `unavailable` for ids from campus A.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
