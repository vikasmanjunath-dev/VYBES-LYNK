# Architecture

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Diagrams, layers, patterns, environments\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## 1. System context

```mermaid
flowchart LR
  S[Student phone<br/>PWA or Android shell] -->|HTTPS| V[Vercel static hosting<br/>CSP, HSTS headers]
  S -->|supabase-js: RPC, Auth, Storage| SB[(Supabase project)]
  S -->|Realtime signals only| SB
  S -->|tiles| MT[MapTiler]
  SB --> PG[(Postgres + RLS)]
  SB --> ST[Storage buckets]
  SB --> EF[Edge Functions<br/>push, purge-storage]
  EF --> FCM[Firebase Cloud Messaging]
  M[Moderator] -->|same app, /admin| S
  CRON[pg_cron] --> PG
```

One static front-end, one Supabase project, two Edge Functions. There is no custom server.

## 2. Front-end layers

```mermaid
flowchart TB
  P[pages/*] --> C[components/*]
  P --> H[hooks: useLiveQuery, useAsync, useLivePins]
  C --> X[context: Auth, Social, Presence, Toast]
  H --> API[lib/api index.ts: api object]
  X --> API
  API -->|real| SA[supabaseApi.ts]
  API -->|demo| DA[demoApi.ts + demo*.ts]
  SA --> SBJS[supabase-js]
  P --> L[lib/*: pure logic, validators, state machines]
```

- **Pages** are route-level screens (`src/pages`), lazy loaded except auth and core tabs.
- **Components** hold feature UI; `components/ui` are primitives (Button, Modal, Field, Chip/Segmented/Toggle, Feedback, Avatar).
- **`lib/`** is framework-free logic with unit tests: request state machine, filters, validators, text hygiene, geo, trust, events, boards, career, feed, study timer, timetable, meetup, digest.
- **`lib/api/types.ts`** defines the `Api` interface. `supabaseApi.ts` and `demoApi.ts` both implement it, so every feature is built and tested twice.
- **Contexts**: `AuthContext` (session, userId, profile), `SocialContext` (connections, people cache, notifications), `PresenceContext` (heartbeat and live state), `ToastContext`.
- **Hooks**: `useLiveQuery` (fetch plus polling plus reload, adaptive intervals), `useLivePins` (map delta), `useAsync`, `useVerifiedOnly`, `useGroupUnread`.

## 3. Data flow: a request through the stack (example: send connection request)

```mermaid
sequenceDiagram
  participant UI as RelationActions
  participant SM as requestMachine (client)
  participant API as api.connections.send
  participant RPC as public.send_request (definer)
  participant DB as connections, request_log
  UI->>SM: can I send? (state, cooldown)
  SM-->>UI: yes
  UI->>API: send(otherId)
  API->>RPC: supabase.rpc('send_request')
  RPC->>RPC: assert_active, blocked pair, same campus, limiter (advisory lock)
  RPC->>DB: insert pending row (unique pair)
  RPC-->>API: row or error code
  API-->>UI: ApiError(code) mapped by errors.ts
  Note over DB,UI: Realtime signal wakes the receiver, who refetches via RPC
```

The client state machine gives instant feedback; the server is authoritative and enforces the same rules.

## 4. Back-end layers

| Layer | Contents |
|---|---|
| Schema | `public.*` tables with RLS on; `private.*` tables not exposed through the API |
| Access | Mostly **no policies, no grants**: tables are reachable only via SECURITY DEFINER RPCs. Direct SELECT is allowed on a short allow-list (profiles, connections, blocks, messages, reports, presence, group_signals) with strict policies. Enforced by `supabase/verify/remote_audit.sql` |
| RPCs | Public functions (count in STATE); each sets `search_path = ''`, and checks the caller as listed in [ACCESS_CATALOG](../reference/ACCESS_CATALOG.md), usually with `private.assert_active()`, input cleaning, throttle, then the work; `revoke ... from public, anon; grant execute ... to authenticated` |
| Helpers | `private.*`: `is_admin`, `is_restricted`, `is_blocked_pair`, `same_campus`, `circle_throttle`, `circle_text`, `cfg`, `board_view`, `feed_unsafe`, `career_scam`, `clean_text`, `scrub` |
| Jobs | `pg_cron`: clear stale presence (2 min), `prune_expired` (daily), `vl-prune-feed`, `vl-prune-study`, `vl-prune-monitor`; Edge Function `purge-storage` removes files from the purge queue |
| Realtime | Only connections, messages and `group_signals`; never presence |
| Storage | Public `avatars` bucket (prefix rule), private `chat-media`, `board-media`, `verify-media` with policies that follow chat/post membership |

## 5. Key design patterns

1. **Additive RPCs.** Never change an existing `returns table`; add a new function. Prevents client/server version skew.
2. **RPC-only tables.** New feature tables have RLS on and no policies; app reaches them by RPC; the audit allow-list never grows.
3. **Derive, do not store.** Study timer, milestones, mutual connections, busy areas, digest are computed on read or on device.
4. **Signals, not content.** Realtime pushes "something changed"; content is fetched through RPCs that apply blocks and sanctions.
5. **Error codes as contract.** Server raises short codes (`room_full`, `scam_risk`); `errors.ts` maps to plain sentences; the list is in `docs/reference/ERROR_CODES.md`.
6. **Defence in depth for text.** `clean_text` on the server and the same logic on the client; `feedUnsafe` mirrored by `private.feed_unsafe`.
7. **Export hook.** Each feature that stores personal data adds a key to `private.export_extras(uuid)`; the function is redefined with all keys each time.
9. **Admin scope.** A moderator check is followed by a campus check (`private.admin_can_user`, `admin_can`, `is_super_admin`); `p33.sql` fails on an unscoped one.
8. **Cron registration blocks.** Jobs scheduled in a `do $$` block that tolerates pg_cron not being installed.

## 6. Deployment topology

```mermaid
flowchart LR
  Dev[Developer machine] -- bash scripts/ops/deploy.sh --> Vercel
  Dev -- SQL editor or supabase db push --> Supabase
  GH[CI workflow] -. checks only .-> Dev
  Health[healthcheck.yml every 15 min] --> Vercel
  Health --> Supabase
```

Deploy runs: install check, typecheck/tests/build, CSP check, upload to Vercel. Database migrations are applied by the owner in order, each with a rollback script under `supabase/rollbacks/`.

## 7. Environments
| Env | Backend | Purpose |
|---|---|---|
| Demo | In-browser `demoApi` + localStorage | Development, e2e, demos |
| Local SQL | Throwaway PostgreSQL 16 + auth shim | `npm run test:sql` |
| Staging | Separate Supabase project | Real-backend run before launch (`docs/STAGING.md`) |
| Production | Single Supabase project (`xqsuwixrvujqpkrmuofq`) | Live |

## 8. Constraints
Single Supabase project; no service-role key in the repo or client; the sandbox used for development cannot reach vercel.com or supabase.co, so live-database changes only happen when the owner applies them.

## 9. Scalability notes
- Query cost: set-based `map_rows`, indexes on foreign keys, delta polling cut payloads.
- Limits: connection pooling of Supabase free tier; chat and feed throttled; `api_log` and `request_log` pruned after 2 days.
- Growth path: read replicas, partitioning of `messages`, per-campus sharding are not needed until tens of thousands of users (`docs/ops/COST_MODEL.md`).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Corrected the claim that every function calls assert_active |
