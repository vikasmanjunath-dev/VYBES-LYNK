# PRD 01: Accounts, onboarding and verification

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must accounts and verification do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/signup` `/login` `/forgot-password` `/reset-password` `/onboarding` `/profile` | **Migrations:** init, g1, `verification`, `google_signin`, `allowed_emails`, `verification_id_photo` | **Tests:** p1-p5 (g1), verification suites, e2e `flow`, `verification`

## 1. Summary
Only real students of the campus get in. An account is created with a college e-mail, a USN (university seat number) and a password, or with Google sign-in on an allowed domain. A trust level shows others how sure the platform is that the person is who they say.

## 2. Problem
Anonymous campus apps attract impersonation and abuse. A USN alone is self-declared and can be copied.

## 3. Users and stories
- As a student I sign up with my college e-mail so that only classmates can see me.
- As a first-year without a USN yet I can still join, and add the USN later.
- As a moderator I can approve an ID-card check so a genuine student gets the verified mark.
- As an owner I can bind each USN to a roster entry (optionally to a specific college e-mail) so impersonation fails.

## 4. Functional requirements

| ID | Requirement |
|---|---|
| ACC-1 | Sign-up requires: college e-mail on the allow-list, full name, USN matching the configured regex (uppercased), password, 18+ confirmation, Terms acceptance checkbox. |
| ACC-2 | The server (trigger) re-validates domain, USN pattern, age, terms and roster status. Failures show one generic message so the form cannot be used as an oracle (no USN or ban lookup for anonymous callers). |
| ACC-3 | `usn_verification` mode is `roster` (default), `mailbox` or `self_declared`; in `self_declared`, year-1 accounts may sign up without a USN and add it later (`set_usn`). |
| ACC-4 | Google sign-in is available for allowed domains (web redirect and native deep link `com.vybeslynk.app://auth-callback`, accepted only within 10 minutes of the app opening Google sign-in). |
| ACC-5 | Password reset by e-mail link; confirmation e-mail required (Confirm email ON). |
| ACC-6 | Onboarding collects photo (uploaded to the avatars bucket under `<prefix><uid>/<file>`), branch, course, year, age visibility, bio, interests (tags) and vibes. |
| ACC-7 | Verification levels: `none` < `listed` (USN on roster) < `email` (confirmed college e-mail, automatic) ; `moderator` = approved by a moderator after ID photo. Level is computed server-side and read only through `verification_status()`. |
| ACC-8 | ID-photo request: student uploads one JPEG (max 1.5 MB, recompressed on phone, metadata stripped), told to cover everything except name, college and face. Max 3 requests per 7 days. |
| ACC-9 | Moderators review in the Verification queue; every photo open is logged; the file is deleted when decided, cancelled, or after 14 days. |
| ACC-10 | Response-time stats (median and counts for decided requests in 7 and 30 days) are visible to moderators (`verification_stats`). |
| ACC-11 | Others see a visible mark for unverified people (`VerifyMark`); verification never blocks any feature. |
| ACC-12 | Deleting an account cascades all data; avatar and media files go to a purge queue processed by the `purge-storage` Edge Function. |
| ACC-13 | Banned users cannot re-register: a keyed hash of their USN is kept in `private.banned_usn` with minimal report evidence. |
| ACC-14 | Accounts are tied to one campus (`profiles.campus_id`, default `dsatm`), locked after creation. |
| ACC-15 | First-years may sign up without a USN and add it later from Profile (once; it must be free). A refused verification shows the student the moderator's reason, if one was given. |
| ACC-16 | Study year is 1 to 5, enforced by the form and by the database (migration 20261222). |

## 5. Rules and limits
- 18+: CHECK constraints on age and the sign-up trigger. The real age is in the owner-only table; public age appears only while "Show my age" is on.
- USN is stored plain only in the owner-only table; public profile keeps a peppered SHA-256 hash (pepper in Vault).
- Sign-up requires `accepted_terms`; `terms_accepted_at` stored.
- Text fields pass through `clean_text` (control, bidi, zero-width characters stripped).

## 6. Privacy and safety
- Roster file contains only USNs (and optionally e-mails); never put real roster data in the repo (`docs/ops/students.sample.csv` is samples only).
- ID photo bucket `verify-media`: private, owner plus moderator while pending, never public.
- No "verified" claim beyond what is stored; the mark states the level.

## 7. Edge cases
- E-mail domain not allowed -> generic failure. Domain list empty/malformed -> server refuses all sign-ups.
- Duplicate USN -> `usn_taken` (client pre-check removed for anonymous users).
- User tries to change campus -> permission denied.
- Photo upload fails -> toast, request not created.
- Moderator approves while student cancels -> last write wins; photo deleted either way.

## 8. Acceptance criteria
1. A user with a non-allowed domain cannot create an account via UI or direct API call.
2. A user under 18 cannot be created even by bypassing the client.
3. After a decision, `verify-media` contains no object for that request within one purge run.
4. A listed-USN student shows `listed`, becomes `email` after confirming, `moderator` after approval.
5. e2e `verification.spec.ts` and SQL tests pass.

## 9. Metrics
Sign-up completion rate, share verified at each level, median ID-review time, rejection reasons, accounts deleted within 30 days.

## 10. Open questions
- Counsel review of the ID-photo flow and of keeping a USN hash after ban.
- Whether to accept non-college e-mail with ID photo only (currently no).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Added ACC-16 |
