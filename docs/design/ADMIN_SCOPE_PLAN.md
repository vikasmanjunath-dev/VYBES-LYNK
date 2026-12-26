# Per-campus admin scope: plan (A-E built, not applied)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: How is admin power limited to one campus?\
Classification: internal\
Source of truth: a proposal; not a statement of what is built; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Needed before campus #2. Today `private.is_admin(u)` means "moderator of everything": campus isolation (`private.is_blocked_pair`) does not restrict admin functions.

## Model
- `private.admins.campus_id uuid null references public.campuses`. `null` = super admin. Existing rows stay `null`, so nothing changes with one campus.
- `private.admin_can(me, campus) = is admin and (scope is null or scope = campus)`.
- `private.admin_can_user(me, target)`: the same, using the target's campus.
- `private.is_super_admin(u)`.
- A row's campus is that of its subject: reported user, content author, requester. No subject (deleted account) = super admin only.
- `campus_id` is not added to content tables.

## Rules
- Lists filter out other campuses. Signatures and `returns table` do not change.
- Actions on another campus raise `not_found`, so nothing leaks.
- A campus moderator cannot act on a report whose reporter or subject is outside their scope.

## The 35 functions that check `is_admin`
| Batch | Functions | Change |
|---|---|---|
| A: helpers | column, three helpers, SQL test `p31` | no behaviour change |
| B: people | `admin_reports`, `admin_act`, `admin_appeals`, `admin_decide_appeal`, `admin_verification_requests`, `admin_decide_verification`, `admin_verification_photo`, `admin_verification_stats`, `verify_media_read` | scope by user |
| C: content | board, circle, event, team-up and feed report/act functions, `admin_feed_pending`, `admin_feed_decide`, `admin_confession_reveal`, `admin_circle_official`, `admin_feedback`, `admin_feedback_done` | scope by author/owner |
| D: overrides | `announce_delete`, `board_create`, `board_media_read`, `media_read`, `event_stats`, `group_manager` | admin override only within scope |
| E: global | `admin_import_roster`, `admin_client_errors` | super admin only |
| E: totals | `admin_insights` | counts limited to scope |
| unchanged | `am_i_admin` | |

One migration and rollback per batch (A: `20261215000000`, B: `20261216000000`, test `p31`; C: `20261217000000`, test `p32`; D and E together: `20261218000000`, test `p33`, which also holds the guard). Read each function body before editing: this inventory comes from a text scan.

## Tests
- `p31`+: two campuses, one moderator each, one super admin; every function above allowed in scope and refused outside it.
- Guard query in the last test: every function that mentions `is_admin` also uses a scope helper or is on a written allow-list.
- Demo backend: it has no campus model (one campus, no isolation), so A+B change nothing there. Scope rules are proven by SQL tests only.

## Client
No screen changes for one campus. The App errors section is left out when the server answers `forbidden`, so no new RPC was needed. There is no roster import screen.

## Owner decisions (proposed defaults accepted 2026-11-27)
1. Who is super admin once campus #2 exists? Proposed: you only.
2. May campus moderators reveal confession authors? Proposed: yes, own campus, still logged as today.
3. Granting a campus moderator: SQL by the owner (proposed) or an in-app screen?

## Not covered
Per-campus USN pattern, roster and legal text (separate P1 item).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
