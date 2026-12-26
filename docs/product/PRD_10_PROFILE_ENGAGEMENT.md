# PRD 10: Profile, badges, share card, digest and growth surfaces

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must profile and engagement do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/profile` `/join` `/dashboard` | **Migrations:** `milestones`, `vibe_results`, `p6_trust` | **Tests:** `badges.test.ts`, `shareCard.test.ts`, `digest.test.ts`, e2e `profilecard`, `digest`

## 1. Summary
The profile is the student's identity card and settings hub. Engagement surfaces (badges, share card with QR, weekly digest, daily prompt, join poster, invite link) help people complete their profile and bring friends, without tracking.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| PRO-1 | Edit name, photo, branch, course, year, bio, interests (tags), vibes; choose map visibility, Ghost mode, show-age toggle, contact-sharing fields. |
| PRO-2 | Badges from fields and milestones (`my_milestones`): verified student, complete profile, found my vibe, and count-based milestones (for example connections, events). Derived on read, never stored, never shown to others or ranked. |
| PRO-2a | Badge catalogue (14): Verified student, Complete profile, Found my vibe, First connection (1), Circle of five (5), Connector (15), Campus connector (30), Joined a circle (1), Circle regular (3), Show-up (going to 1 event), Checked in (1), Regular at events (5), Event host (1), Seasoned host (3). |
| PRO-3 | Shareable profile card: a picture generated on the device (name, branch, year, optional items, QR to profile); switches decide what appears; shared via share sheet or saved. Nothing uploaded. |
| PRO-4 | "My reports": outcome per own report (open / reviewed, no action / reviewed, action taken). Never the sanction, moderator note or anyone else's report. |
| PRO-5 | Weekly digest card ("Your week"), once per ISO week, device-local dismissal, never shown when empty. Contains requests waiting, unread, new connections, events in next 7 days, answers on team-ups. |
| PRO-6 | Daily prompt (conversation starter) on the dashboard. |
| PRO-7 | Join poster `/join`: public QR of the sign-up URL, three steps, print/copy/sign-up buttons. QR drawn locally, no tracking id. |
| PRO-8 | Invite friends: share/copy sign-up link; only college-email holders can join. |
| PRO-9 | Download my data (JSON export, rate limited) and delete account. |
| PRO-10 | Theme: light, dark, system; reduced motion respected. |
| PRO-11 | Quiet hours (daily window) and per-type pop-up switches (connection requests, accepted requests, new messages), all device-local; unread counts and badges always update. |
| PRO-15 | Text size (Default / Large 112.5% / Largest 125%) in Appearance: device-local, applied at boot by scaling the root font size (all sizes are rem), checked for no horizontal overflow at 360 px on the main screens. |
| PRO-19 | Send feedback (Profile): bug / idea / other, 5-500 characters, 5 a day, with the screen the person came from attached. Moderators read and close notes in Admin > Feedback. Stored in `app_feedback` (RPC-only), in the data export, closed notes pruned after 180 days. HI/KN translated. |
| PRO-18 | Profile nudge on the dashboard: progress bar and the next missing step (photo, bio of 20+ characters, 3+ interests, vibe quiz). Rules in `lib/completeness.ts`. Hides itself when complete; the X hides it on this device (`vl-profile-nudge:<u>`, a clearable trace). HI/KN translated. |
| PRO-17 | In-app Activity page (`/activity`, dashboard link with unseen count): a device-local log (last 30, per person) of new requests, accepts and messages, recorded even when that pop-up is switched off or in quiet hours; repeat messages from one person collapse to one line; club notices and event reminders seen by the dashboard cards are added once each (never return after Clear); listed under "Data on this device" and cleared by its Clear. Filter: All, People, Messages, Campus. Nothing leaves the device. |
| PRO-16 | "Reduce motion" switch in Appearance: device-local override that forces the same calm motion as the OS setting (`html.reduce-motion` CSS + framer `reducedMotion="always"`); off follows the device. |
| PRO-14 | Profile > "Data on this device": shows how many remembered items (drafts, Find filters, recent searches, dismissed suggestions, digest marks) are stored here and clears them in one tap; language, theme, notification and quiet-hour settings and the daily meet-up share limit are kept. |
| PRO-13 | Language: English, Hindi or Kannada for the tab bar, Circles switch, Find page, chat box, Go live label and the dashboard and profile headings (Profile -> Appearance). Device-local; `html lang` follows the choice; all other text stays English. Dictionaries in `src/lib/i18n.ts` (the compiler requires every key in every language). |
| PRO-12 | Mentoring and timetable sharing toggles live on their feature pages. |

## 3. Privacy
Export excludes the USN hash and messages you received (they are the sender's data). Share card is rendered with canvas on device; QR encodes the profile URL only.

## 4. Acceptance criteria
1. Export contains every `private.export_extras` key (saved filters, vibe result, check-ins, board votes, feed, timetable).
2. Share card toggles remove the corresponding text from the image.
3. Digest appears at most once per ISO week per user and device.
4. Deleting the account removes all rows and queues storage purge.

## 5. Metrics
Profile completion rate, share-card shares per 100 users, invite link opens (not tracked; use sign-up volume), digest dismiss rate, export/delete counts.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
