# Debug run, 2026-12-27

Version: 1.0\
Owner: product owner\
Classification: internal\
Current as of: 2026-12-27

50 checks. Migrations 20261229000000 to 20261229000300 are not applied to live.

| Check | Area | Result |
|---|---|---|
| D-01 | demo account deletion | fixed F-97 (demo still forgets a ban when a banned account is deleted; server keeps it: open) |
| D-02 | demo mutes per account | fixed F-98 |
| D-03 | push function delivery core | clean: dead-token rules and per-send catch, core.test.ts |
| D-04 | push function auth and claim/done | clean: secret header, attempts<3, skip locked; a run over 1 min could resend (accepted) |
| D-05 | purge-storage function | clean: failed buckets stay queued, core.test.ts |
| D-06 | account-file purge paths per bucket | clean: folder index matches upload paths |
| D-07 | push outbox triggers | clean: blocked and restricted pairs skipped |
| D-08 | failed loads shown as empty | fixed F-99 |
| D-09 | avatar upload cleanup | fixed F-100 |
| D-10 | demo group delete/report permissions | fixed F-101 |
| D-11 | demo people-search budget | fixed F-102 |
| D-12 | demo export budget | clean: 5 per hour, same as export_per_hour |
| D-13 | moderator history ordering | fixed F-103 |
| D-14 | editing a running event | fixed F-104 |
| D-15 | editing a circle after its meet-up | fixed F-105 |
| D-16 | two moderators on one people report | fixed F-106 |
| D-17 | two moderators on content reports | clean: dismiss only updates open rows |
| D-18 | appeal decided twice | clean: SQL and demo require pending |
| D-19 | verification decided twice | clean: demo raises invalid_transition |
| D-20 | account switch in a second tab | clean: Gate keys the tree by user id |
| D-21 | password recovery session | clean: AuthContext keeps recovery status; expired link screen |
| D-22 | forgot-password screen | clean: validates, same message path, fixed redirect |
| D-23 | return path after login | clean: returnPath refuses external and auth paths |
| D-24 | Google sign-in deep link | clean: accepted only inside the started window |
| D-25 | push token on sign-out | clean: server removal first, bounded wait |
| D-26 | notification tap URL | clean: isAppPath refuses off-app URLs |
| D-27 | realtime channel cleanup | clean: each subscribe returns removeChannel; tables in publication |
| D-28 | overlapping live refreshes | clean: useLiveTick serialises with one follow-up |
| D-29 | presence watch lifecycle | clean: stops on unmount, denial and expiry |
| D-30 | map pin staleness | clean: full snapshot every 60 s, stale pins expire on errors |
| D-31 | dialog accessibility | clean: focus trap, top-most Escape, focus return |
| D-32 | Android back button | clean: closes top overlay first |
| D-33 | earlier-messages pagination | clean: dedupe and dropped-row retention |
| D-34 | show-more over server row caps | clean: inPages.test.ts |
| D-35 | people report queue cap | clean at campus scale; past 200 open reports the oldest would drop (noted) |
| D-36 | moderator per-day figures timezone | clean: Asia/Kolkata set, not redefined later |
| D-37 | calendar export | clean: UTF-8 folding, escaping, end after start |
| D-38 | datetime-local conversion | clean: local wall clock both ways |
| D-39 | chat photo preparation | clean: re-encoded (EXIF dropped), size capped |
| D-40 | board photo replace/remove | clean: old file queued, path regex enforced |
| D-41 | direct chat send and draft | clean: draft cleared only for what was sent |
| D-42 | group chat failed send | clean: text restored to its own chat |
| D-43 | join and invite page | clean: no tracking parameter |
| D-44 | sign-up and onboarding validation | clean: limits match server |
| D-45 | crash report scrubbing | clean: email, id, USN, coordinates, query strings removed |
| D-46 | Vercel headers and rewrite | clean: CSP covers Supabase and tiles |
| D-47 | service worker notification tap | clean: focuses or opens the app |
| D-48 | roster SQL generator | clean: quotes escaped, BOM trimmed by trim() |
| D-49 | config SQL generator | clean: placeholder domain refused |
| D-50 | server error codes mapped to text | clean: only invalid_roster unmapped (admin script only) |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-27 | engineering | Created |
