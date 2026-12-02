# Group 2 evidence - before / after (2026-11-10)

Method: `scripts/evidence/perf/run.sh before|after` (raw output in `perf-before.txt`, `perf-after.txt`). PostgreSQL 16 on a 2 vCPU host, 16 pgbench clients, database layer only (no PostgREST, no network). "before" = the original `active_people()`; "after" = the code in this repo. The load generator and the database share the 2 vCPUs, so absolute numbers are pessimistic and noisy (about +-15 %); the ratios are the finding. 0 failed transactions in every run.

## Pf-01 map query (set-based) and Pf-02 payload

| Scale | Before `active_people` p95 / calls/s | After `active_people` (same shape, set-based) | After `active_pins` snapshot | After `active_pins` delta |
|---|---|---|---|---|
| 1x: 3,000 students, 733 live | 160.7 ms / 137 | **69.8 ms / 352** | 85.8 ms / 272 | **58.7 ms / 478** |
| 5x: 15,000, 3,715 live | 632.5 ms / 29.6 | **216.5 ms / 88.6** | 276.1 ms / 68.4 | 155.7 ms / 132 |
| 10x: 30,000, 7,447 live | 1,185.6 ms / 15.0 | **455.8 ms / 41.4** | 548.5 ms / 33.7 | 286.3 ms / 66.8 |

Read honestly: the set-based rewrite alone is 2.3x (1x), 2.9x (5x) and 2.6x (10x) faster. The snapshot, which the client still takes once a minute, is a little slower than `active_people` because it also builds the coarse grid and the `gone` list: at **5x its p95 (276 ms) is above the 250 ms target** and at 10x (548 ms) well above it. Capacity at 5x is about 68 snapshots/s or 130 deltas/s on 2 vCPUs. What carries the load is that 2 in 3 polls are deltas / counts, not that the snapshot is cheap. Sizing statement for B-03: at 5x use a database tier with more than 2 vCPUs, or lengthen the snapshot interval.

Differential test (`supabase/tests/g2.sql`): old and new return the same set of people for every viewer type (stranger, connection, blocked, banned, ghost, expired) - passes.

### Bytes per poll and per hour (1x, 733 live, viewer sees everybody)

| | Raw | gzip |
|---|---|---|
| Before: full rows every 15 s | 270,377 B / poll -> **63 MB / hour** (240 polls) | 14,479 B / poll -> 3.5 MB / hour |
| After: snapshot | 126,807 B | 7,837 B |
| After: delta (20 s) | 6,327 B | 748 B |
| After, one hour of active use: 60 snapshots + 120 deltas | **8.4 MB / hour (-87 %)** | **0.56 MB / hour (-84 %)** |

An idle tab polls every 60 s and a hidden tab does not poll. The count RPC for the dashboard is 0.1 KB.

## Pf-03 chat rate limit

`messages` with 1,000,000 rows, "messages sent by this user in the last minute":

| | Plan | Execution time (3 runs) |
|---|---|---|
| Before | Seq Scan on messages | 63.3 / 72.1 / 68.4 ms |
| After (`messages_sender_idx`) | Index Only Scan | **0.094 / 0.048 / 0.059 ms** (about 1,000x) |

## P-03 directory scraping (one signed-in student, 3,000 profiles)

| | Profiles harvested | Calls | Stopped by |
|---|---|---|---|
| Before | 2,999 of 2,999 | 80 | nothing (finished all filters in 0.20 s) |
| After | 1,020 of 2,999 | 28 | `rate_limited` (row budget 1,500 per hour; offset cap 300) |

The budget slows a harvest to one third of the campus per hour per account; it does not stop a person with several verified accounts. Limits are in `private.config`.

## Sa-02 what a stranger sees

Before: every connected student could read `presence` rows directly (exact coordinates for everyone with visibility 'everyone', the default). After: default visibility 'connections'; strangers see a ~100 m grid and a minute-rounded last-seen; `presence` is readable only for your own row and is no longer in the Realtime publication. Proven by the SQL tests (N5-N8, N17 mutants all killed).

## Mutation tests (T-02)

| | Audit baseline | Now |
|---|---|---|
| SQL mutants killed | 14 of 19 (after the first fixes) | **29 of 30** (`mutation-sql.txt`); the survivor, M9a, is an equivalent mutant: the RPC no longer writes the coordinates but the `presence_guard` trigger would null them anyway (M9b removes both and is killed) |
| TypeScript mutants killed | 7 of 7 | **22 of 22** (`mutation-ts.txt`); one survivor in the first full run (raw error text could reach the UI) led to `errors.test.ts`, then killed |

## Coverage floors (T-03)

Thresholds are enforced in `vite.config.ts` (`npm run test:coverage`) and in CI; see the gate record for the measured values.
