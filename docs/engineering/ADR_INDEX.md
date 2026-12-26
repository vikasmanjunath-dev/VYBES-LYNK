# Architecture decision index

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Decision index (long form in `DECISIONS.md`)\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Source of truth for the reasoning: `DECISIONS.md` at the repository root. This index lists each decision with its status and where it is enforced.

| ID | Decision | Rationale | Enforced in |
|---|---|---|---|
| ADR-01 | React 19 instead of 18 | Everything used works on both | `package.json` |
| ADR-02 | Supabase (Postgres + RLS + RPC) as the only backend | One managed service, SQL-testable rules | `supabase/` |
| ADR-03 | RPC-only tables | Smaller attack surface; server decides visibility | migrations, `remote_audit.sql` |
| ADR-04 | Location off by default; strangers on a ~100 m grid | Stalking risk | `update_presence`, `map_rows` |
| ADR-05 | Polling for the map, Realtime for signals only | No Realtime on presence for privacy | `useLivePins`, publication list |
| ADR-06 | USN verification default `roster` | Stops impersonation without knowing mail format | `private.config.usn_verification` |
| ADR-07 | Block/report on every content type | Safety is a feature | all report tables |
| ADR-08 | No ratings, comments, public replies | Avoid pile-ons and extra moderation load | feed, boards |
| ADR-09 | Derived data instead of stored (timer, badges, digest) | Fewer writes, less data held | libs and RPCs |
| ADR-10 | Client text hygiene mirrors server | Instant feedback, server authoritative | `text.ts`, `clean_text` |
| ADR-11 | OSM/MapTiler tiles with CSS filter, no second host | Simplicity | `CampusMap` |
| ADR-12 | Hand-written clustering | No plugin dependency | `map/pins` |
| ADR-13 | Chat retention default 365 days (proposal) | Needs counsel/owner decision | config key |
| ADR-14 | Seed refuses to run unless `vl.allow_seed='yes'` | Prevent loading fakes in production | `seed.sql` |
| ADR-15 | No deploy workflow in CI | Secrets stay with the owner | `.github/workflows` |
| ADR-16 | Meet-up share is plain text, no storage | Avoids false reassurance and extra data | `lib/meetup.ts` |
| ADR-17 | Confession author look-up only for reported posts, with reason, logged | Safety vs anonymity | `admin_confession_reveal` |
| ADR-18 | Multi-campus via data, not code | Reuse | `campuses`, `same_campus` |
| ADR-19 | Additive RPC rule | Avoid breaking clients | conventions |
| ADR-20 | Crash reports go to own RPC, scrubbed | No third-party processor | `errorReport.ts`, `report_client_error` |

Add a new row whenever a decision changes behaviour users or moderators would notice, and add the long form to `DECISIONS.md`.

| ADR-21 | Moderator scope by one nullable campus column | No behaviour change with one campus; no campus column on content | `docs/design/ADMIN_SCOPE_PLAN.md` |
| ADR-22 | Confession drafts are never stored on the device | Shared or borrowed phones | `FeedComposer.tsx` |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
