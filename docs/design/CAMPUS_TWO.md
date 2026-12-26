# T-124: per-campus USN, roster and legal text (design, not built)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: What is needed to add a second campus?\
Classification: internal\
Source of truth: a proposal; not a statement of what is built; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Status: draft for owner approval. Build only after the first campus launches (T-123).

## Already per campus [F]
`public.campuses` (name, e-mail domains, map bounds), `profiles.campus_id` chosen from the e-mail domain, cross-campus isolation through `private.is_blocked_pair`, campus-scoped moderators.

## Still single-campus [F]
| Gap | Today | Risk |
|---|---|---|
| USN pattern | one `usn_regex` in `private.config`; one `VITE_USN_REGEX` in the build | another college's numbers are refused at sign-up |
| Sign-up check | one `usn_verification` mode | a college without a roster cannot differ |
| Roster | one table, no campus column | a USN rostered by one college is accepted with another's mailbox when the row has no e-mail |
| Unknown domain | profile falls back to the default campus | a misconfigured domain puts strangers into DSATM |
| Legal text, contacts | build-time `VITE_*` values | the wrong grievance officer is shown |

## Proposal
1. Add nullable `campuses.usn_regex`, `campuses.usn_verification` (null = today's global value).
2. Add nullable `private.usn_roster.campus_id` (null = default campus); sign-up matches the row's campus to the mailbox domain.
3. With two or more active campuses, refuse sign-up for a domain no campus lists, instead of defaulting.
4. New RPC `campus_public(domain)` returns name, contacts and safety contact for the sign-up, Safety and Legal pages. Additive; no existing function changes.
5. Legal body stays one document with named fields per campus, unless counsel requires separate texts.
6. Client stops enforcing the USN pattern when it cannot know the campus; the server stays the judge.

## Options for the data
| Option | For | Against |
|---|---|---|
| One database, more columns (proposed) | cheapest; isolation already tested | one outage or leak affects every college |
| One project per college | strongest separation | N deployments, N migrations; breaks the one-project rule |
| One database, separate schemas | middle | rewrites every function |

## Questions for the owner and counsel
1. Is the second college a separate data fiduciary needing its own agreement? (recommended default: yes, sign before importing any roster)
2. May both colleges' data sit in one project and region? (default: yes, if the agreement says so)

## Done when
Two campuses in the local test database: each accepts only its own USN pattern and roster, an unlisted domain is refused, each sees its own contacts, and the rollback restores today's behaviour.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
