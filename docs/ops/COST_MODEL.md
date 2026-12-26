# Cost model at 1x / 5x / 10x (B-03)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: What will running the app cost?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**What is measured and what is not.** Payload sizes are measured (`docs/audit-evidence/perf-after.txt`, 3,000 students, 733 live). Usage (how many students, how long) and **all prices are not known** and are inputs you supply. This file contains **no prices**: take them from the vendors' current pricing pages for the plan you buy. Re-run with your numbers: `EGRESS_USD_PER_GB=<x> DB_RPC_USD_PER_MILLION=<y> node scripts/ops/cost-model.mjs`.

## Measured inputs
| Item | Raw | Gzip |
|---|---|---|
| Map snapshot (733 live pins) | 126.8 KB | 7.8 KB |
| Map delta (20 s) | 6.3 KB | 0.75 KB |
| Client policy | snapshot every 60 s, delta every 20 s (so 60 + 180 calls per viewer hour), slower when idle, none when the tab is hidden | |

## Assumptions to replace (defaults in the script)
Half of students open the app on a day (`DAILY_ACTIVE_SHARE=0.5`), one hour of map time per active student per day (`VIEWER_HOURS_PER_DAY=1`), 30 days, 24.4% of students visible at once (what the 3,000-student test seeded). **ASSUMPTION - not data from a real campus.**

## Result (output of the script, `docs/audit-evidence/cost-model.txt`)
| Size | Students | Live | Snapshot (gz) | Per viewer-hour (gz) | Requests / day | Egress / month (gz) | Egress / month (if not compressed) |
|---|---|---|---|---|---|---|---|
| 1x | 3,000 | 733 | 7.7 KB | 0.6 MB | 0.36 M | **27 GB** | 394 GB |
| 5x | 15,000 | 3,665 | 38 KB | 3.0 MB | 1.8 M | **681 GB** | 9.8 TB |
| 10x | 30,000 | 7,330 | 77 KB | 6.1 MB | 3.6 M | **2.7 TB** | 39 TB |
| Money | | | | | | n/a: needs your price inputs | |

## What this tells you
1. **Transfer grows with the square of campus size** (more viewers x more pins per call): 10x the students is about 100x the map traffic. At one campus (1x) it is small; at 5x and above it is the line item that matters, and it is the first thing to fix (below).
2. **Whether responses are really gzip-compressed on the hosted API is NOT VERIFIED.** The gz column assumes they are; the raw column is the worst case (14x larger). Check `content-encoding` on a real `active_pins` response in staging before trusting the cheaper column.
3. Database timing from the same test (p95): snapshot 86 ms at 3k, 276 ms at 15k, 549 ms at 30k on a 2-vCPU box. A hosted compute tier must be chosen against these, not against this file.

## Levers, in order of value (nothing below is built unless stated)
- Longer polling when the viewer is stationary (built: 60 s idle); a map "cluster" mode that returns counts per grid cell instead of pins when zoomed out (not built; would flatten the N-squared growth).
- Cap the snapshot to the viewport (not built).
- Realtime push instead of polling (rejected on privacy grounds, see `DECISIONS.md` G2).
- Hard ceiling on transfer: set a spend cap / alert in the hosting dashboards ([OWNER]).

## Owner inputs
Plan and unit prices (Supabase: compute, egress, storage, MAU; Vercel: bandwidth, function invocations if used; map tile provider: requests / month), expected enrolment and daily-active share, and a monthly budget at which you want an alert.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
