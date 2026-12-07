# VYBES LYNK

> Find your people. Discover your vibe. Build your circle.

A mobile-first, installable PWA where **verified students of one campus** discover and connect with each other - by branch, year, vibes and interests - and see who is around on a live campus map.

**Stack:** React 19 + Vite + TypeScript + Tailwind CSS · Supabase (Auth, Postgres + Row Level Security, Realtime for connection and chat signals only, Storage) · Leaflet + OpenStreetMap (no API key).

**Documentation:** start at [`docs/INDEX.md`](docs/INDEX.md) (PRDs, architecture, security, testing, generated database/RPC/route references). Rebuild the references with `npm run docs:gen`.

---

## 1. Try it in 60 seconds (demo mode - no server)

```bash
npm install
npm run dev:demo
```

Open the printed URL. With no Supabase keys the app runs against an **in-browser fake backend** with 30 fake students.
Log in as `aarav.joshi1@college.edu` / `Vybes@123` (any student in `src/demo/students.json` works), or sign up with any `@college.edu` address and a USN like `1DT26CS901` (you must be 18+ and accept the Terms). The demo **moderator** is `admin@college.edu` (same password): Profile -> Moderation.

Tip: open the app in **two tabs** and log in as two different people - data is shared between tabs and requests/pins update live, just like the real thing. Demo data lives in your browser's localStorage (clear it to reset).

## 2. Run it for real (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. **Database:** open *SQL editor* and run the files in `supabase/migrations/` **in order** (or `supabase db push`). `20260101000000_init.sql` is never edited; later files (`2026111*`) are idempotent, each has a matching undo script in `supabase/rollbacks/`. First enable **pg_cron** (*Database -> Extensions*) so `20261111000100_g1_privacy_storage.sql` can schedule the location cleanup itself.
3. **(Optional) demo data:** run `supabase/seed.sql` - 30 fake students spread over the campus (password `Vybes@123`). Keep them "active" by enabling the `pg_cron` extension (*Database -> Extensions*) and re-running the last part of the seed (it schedules `private.demo_presence_tick()` every minute). Never seed a production project.
4. **Auth settings** (*Authentication*):
   - *Providers -> Email*: keep **Confirm email ON**. This is what makes accounts "verified students" - only someone who can read mail at your college domain can log in.
   - *URL Configuration*: set **Site URL** to your deployed URL and add `https://YOUR-URL/reset-password` (and `http://localhost:5173/reset-password`) to **Redirect URLs**.
5. **Env:** `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (*Project Settings -> API*; the anon key is designed to be public - security comes from RLS).
6. `npm run dev`.

### Production checklist
The full owner checklist is **`docs/RELEASE_CHECKLIST.md`**. A real production build **fails** (and the app refuses to start) while the placeholder `college.edu`, OSM tiles, a missing grievance officer / contact, or an unverified campus box remain (`src/config/releaseCheck.ts`).
- Server config from your env: `npm run config:sql` (campus box, e-mail domains, avatar URL prefix) - run the output once per project.
- **USN verification** (`private.config.usn_verification`): `roster` (default; import the registrar's list with `npm run roster:sql -- students.csv`, optionally with the college e-mail per student for a strong binding), `mailbox` (the mailbox must be the USN, e.g. `1ms21cs001@...`), or `self_declared` (anyone with a college mailbox may claim any free USN - only for demos). Unknown values behave like `roster`. **With the default, nobody can sign up until the roster is imported.**
- Stale coordinates: `private.clear_stale_presence()` is scheduled every 2 minutes **if pg_cron is enabled** (a trigger also forces coordinates to NULL whenever someone is not live / in Ghost mode, and `update_presence` sweeps opportunistically). Verify with `select * from cron.job;`.
- **Photos:** deploy the Edge Function `supabase/functions/purge-storage` and schedule it (header of `index.ts`); without it, replaced / removed / account-deleted photos stay in Storage.
- Real-backend staging run: `docs/STAGING.md` (`T-01` stays OPEN until it has passed once).
- **Security headers** (`vercel.json`): CSP, HSTS, frame and referrer rules. If you change the Supabase domain or the tile provider, update `connect-src` / `img-src` there too.
- Backups, restore drill, rollback and incident steps: see **`RUNBOOK.md`**.
- Supabase's built-in email sender is rate-limited; configure custom SMTP for real sign-ups.
- Map tiles: the public OpenStreetMap server has a [usage policy](https://operations.osmfoundation.org/policies/tiles/) that forbids heavy use without permission and allows blocking without notice. `VITE_TILE_URL` and `VITE_TILE_ATTRIBUTION` are **required** for a production build (the OSM default is a dev/demo fallback only); add the provider's host to `img-src` in `vercel.json` (the build checks this).
- **Create your first moderator** (SQL editor), after that person has signed up:
  `insert into private.admins (user_id) select id from auth.users where email = 'you@yourcollege.edu';`
  Admins get a *Moderation* button in Profile (reports -> dismiss / warn / suspend / ban / remove photo / restore).
- Give `docs/legal/COUNSEL_BRIEF.md` and `docs/legal/DATA_MAP.md` to your lawyer; the Privacy Policy and Terms (`src/pages/LegalPage.tsx`) show "pending counsel review" until `VITE_LEGAL_REVIEWED=true`.

## 3. Changing the campus

Two places must agree - the app (for the map) and the database (which enforces the boundary, **never trusting the client**).

**Map centre + boundary** - edit `.env`:

```
VITE_CAMPUS_NAME=Your College
VITE_CAMPUS_LAT=12.825089        # centre
VITE_CAMPUS_LNG=77.515091
VITE_CAMPUS_RADIUS_M=300       # boundary = box this far from the centre
# VITE_CAMPUS_ZONES=[...]      # optional named areas for "Busy areas" (see .env.example); default = 3 x 3 compass grid
```

then print and run the matching SQL in the Supabase SQL editor:

```bash
npm run campus:sql
# update private.config set value = '{"south":...}'::jsonb where key = 'campus_bounds';
```

(Pick the centre by right-clicking your campus in Google/OpenStreetMap -> "copy coordinates".) The default is a placeholder in Bengaluru.

**Allowed email domains and USN format** - `.env` (client-side validation) **and** database (enforced on sign-up):

```
VITE_ALLOWED_EMAIL_DOMAINS=yourcollege.edu.in,students.yourcollege.edu.in   # empty = any domain
VITE_USN_REGEX=^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$
```
```sql
update private.config set value = '["yourcollege.edu.in","students.yourcollege.edu.in"]' where key = 'allowed_email_domains';
update private.config set value = '"^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$"'              where key = 'usn_regex';
```

Other knobs in `private.config`: `request_rate_limit_per_hour` (20), `report_rate_limit_per_hour` (10), `decline_cooldown_hours` (24), `active_window_seconds` (180). Dropdown lists: `VITE_BRANCHES`, `VITE_COURSES`. (Vibes are fixed in `src/config/options.ts` *and* the `profiles.vibes` CHECK constraint.)

## 4. Deploy

Any static host works; the app is a plain Vite build (`npm run build` -> `dist/`).

- **Vercel:** import the repo, framework preset *Vite*, add the `VITE_*` env vars. `vercel.json` already rewrites all routes to `index.html`.
- **Netlify:** build command `npm run build`, publish dir `dist`, add the env vars. `public/_redirects` handles client-side routing.
- Geolocation and the PWA install prompt require **HTTPS** (both hosts provide it).

## 5. How privacy and safety work

| Concern | How it is enforced |
|---|---|
| Who can read what | RLS on every table. `profiles` readable by signed-in students except blocked pairs; `usn_hash` is hidden with **column-level privileges**; private data (USN, phone, sharing choices, consent) lives in `profile_private`, owner-only. |
| Writes | Clients cannot write `presence`, `connections`, `blocks` or `reports` directly. All writes go through `SECURITY DEFINER` RPCs that validate everything (`send_request`, `respond_request`, `update_presence`, `block_user`, ...). |
| Location | **Off by default**; consent screen before first share (recorded server-side, required by `update_presence`). Heartbeat every 30 s. Server rejects positions outside the campus box, rounds to 4 decimals (~10 m), stores only the *latest* position (no history). A jump of more than 150 m faster than 20 m/s marks the position *unverified* for 10 minutes (connections only see it). Active = heartbeat < 3 min old; older pins vanish. Ghost mode stores nothing and hides you. |
| Map card | Shows name, photo, course, year, branch, interests, vibes. The map functions (`active_pins`, `active_count`) have no USN/email/phone column at all. |
| Contact details | `get_connection_contacts()` returns email / phone / USN only for **accepted** connections and only the ones that person switched on. |
| Requests | One row per pair (unique index) -> no duplicates; no self-requests; no re-send while pending; 24 h cooldown after a decline (for the requester only); 20 requests / hour (config `request_rate_limit_per_hour`), counted server-side under an advisory lock; sending to an account that vanished answers `unavailable`. |
| Block / report | Blocking removes any connection, hides both people from each other everywhere (profiles, search, map, requests) and is checked by a function used inside RLS policies. Reports are write-only for students. |
| Account deletion | `delete_my_account()` deletes the auth user; every table cascades. The app removes avatar files via the Storage API first. |
| Age | 18+ enforced by CHECK constraints and the sign-up trigger. The real age lives in the owner-only table; the public `profiles.age` is filled only while *Show my age* is on (a trigger keeps them in sync) - hidden ages never match age filters. |
| Map audience | `visibility` = connections only (**the default for new accounts**) or everyone. The `presence` table is readable only by its owner; everybody else is served by the set-based `private.map_rows` behind `active_pins(p_since)` (snapshot or delta), `active_count` and `people_*` RPCs. Connections get ~10 m positions; non-connections who may see you get a 3-decimal (~100 m) grid cell and a minute-rounded last-seen. Changes to visibility / blocks reach other people's maps within 60 s (the next snapshot). |
| Chat | `messages` is readable only by the two people of an *accepted, unblocked* connection (RLS) and written only through `send_message` (length 1-1000, 30 / minute). Unconnect / block / delete-account remove the history (ON DELETE CASCADE). `prune_expired()` also deletes messages older than `chat_retention_days` (365 *proposed*, `null`/0 disables; the period is an owner/counsel decision). Text is cleaned of control, bidi and zero-width characters on the server and in the client. |
| Moderation | `private.admins`, `private.sanctions`, report status columns; warn / suspend / ban hide the person everywhere (RLS, search, map, requests, chat) and block their writes. Admin RPCs check `private.is_admin()`; admins cannot be sanctioned through the app. |
| Circles | Tables are RPC-only (no policies, no grants). Member lists are visible to members only; block pairs and restricted users are excluded; owner limits, per-day create cap, bans, owner succession and admin hide/restore are enforced in SQL (`supabase/tests/p1.sql`). |
| Suggestions | `suggested_people` is read-only and stores nothing; it never returns people you blocked / who are suspended / already connected, returns only facts you can already see, and is capped (20 rows, 60 deep, 120 calls/hour). Tested in `supabase/tests/p2.sql`. |
| Team-ups | RPC-only tables; answers visible to the post author only; the accepted team sees each other; blocks/suspensions/expiry/hidden enforced in SQL (`supabase/tests/p3.sql`); limits are constants in `private.teamup_limit()`. |
| Campus events | RPC-only tables; counts for everyone, "friends going" limited to the viewer's own accepted connections; host sees counts only; blocks/suspensions/cancel/hidden enforced in SQL (`supabase/tests/p4.sql`); limits are constants in `private.event_limit()`. |
| Boards and reactions | RPC-only tables; posts expire, contact only through Connect (no phone/e-mail fields); mentor offers need year 3+; blocks/suspensions/closed/hidden enforced in SQL (`supabase/tests/p8.sql`); one reaction per person per message between connected, unblocked people; limits are constants in `private.board_limit()`. |
| Busy areas | Computed on the device from the pins the server already returned; no new data is sent or stored. Areas come from `VITE_CAMPUS_ZONES` or a compass grid. |
| Trust | `my_report_outcomes` (own reports, category only) and `mutual_connections` (accepted both ways, blocks/sanctions excluded, throttled) are read-only RPCs; badges, icebreakers and quiet hours are client-only (`supabase/tests/p6.sql`). |
| Digest and join poster | Computed and stored on the device only (`vl-digest-seen:<user>`); the QR code encodes the sign-up address only and is drawn locally. |
| Terms | Sign-up requires the checkbox; the trigger rejects accounts without `accepted_terms` and stores `terms_accepted_at`. |
| USN | Stored plain only in the owner-only table; the profile keeps a peppered SHA-256 hash for duplicate detection and exact-match search. |

## 6. Scripts and tests

| Command | What it does |
|---|---|
| `npm run dev` / `npm run dev:demo` | Dev server (real backend / forced demo mode) |
| `npm run build` | Typecheck + production build |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript |
| `npm test` | Vitest unit + component tests (266): every request state x action, cooldown and rate limit, filters, validators, active-user expiry, coordinate rounding and campus boundary, sheet detents, pin states and clustering, form validation states, the pin sheet, UI primitives, and the demo backend's rules |
| `npm run test:sql` | Applies the migration + seed to a throwaway local **PostgreSQL 16** and runs 283 `ok -` assertions on RLS, privileges, RPC rules, rate limits, cooldown, blocks, deletion, age/terms, visibility, the map core (differential test), plausibility, text cleaning, retention, health, seed guard, and an up/up/down round trip of every migration. Mutation runs: SQL 45/47 killed (2 documented non-bugs), TS 22/22 (`scripts/mutation`). Needs Postgres 16 binaries (set `PGBIN`). Uses a small shim for Supabase's `auth`/`storage` schemas. |
| `npm run test:e2e` | Playwright against a demo-mode production build (24 tests): the sign up -> go live -> second user sees pin -> request -> accept -> both Connected flow at 390x844, 768x1024 and 1440x900 in light and dark; chat; decline/block/report; moderation; axe (zero serious/critical) on every page at every viewport and scheme; a keyboard-only map run; visual snapshots of each screen in light, dark and reduced-motion (`e2e/visual.spec.ts-snapshots`, refresh with `--update-snapshots`); and a 60-live-pin pan benchmark. Set `PW_CHROME_PATH` to use an installed Chrome; otherwise run `npx playwright install chromium` first. |
| `npm run size` | Initial JS budget check (gzipped, must stay under 250 KB; currently about 197 KB) |
| `npm run verify` | lint + typecheck + unit tests + build |
| `npm run gen:seed` | Regenerate `supabase/seed.sql` from `src/demo/students.json` |
| `npm run campus:sql` · `config:sql` · `roster:sql` | Print the SQL for your campus boundary / settings / student roster |
| `npm run licenses` · `licenses:check` | Regenerate `THIRD_PARTY_NOTICES.md` / fail on an unknown or copyleft licence |
| `npm run staging` · `drill:local` · `verify:headers` · `csp:check` | Real-backend smoke test (needs a staging project) · local backup/restore drill · header check on a URL · CSP in sync |
| `node scripts/ops/healthcheck.mjs` | Site + database + auth probe (also run every 15 min by `healthcheck.yml`) |
| `node scripts/ops/cost-model.mjs` · `node scripts/perf/android-profile.mjs <url>` | Transfer model at 1x/5x/10x · emulated mid-range Android profile (`docs/ops/`, `docs/testing/`) |

### Design system

Apple-style tokens live in `src/index.css` (CSS variables, light and dark) and `tailwind.config.js` (type scale `text-largetitle` ... `text-caption`, radii `rounded-control/button/card/sheet`, elevation `shadow-card/floating/sheet`). System font stack only (no web fonts). Motion uses Framer Motion, loaded lazily (`src/lib/motion.tsx`: spring-sheet, spring-snappy, ease tokens, reduced-motion handled by `MotionConfig`). Open **`/design`** (public) to see every component in light and dark side by side.

## 7. Project layout

```
src/
  config/        campus + option lists (env driven)
  lib/           request state machine, filters, validation, geo, errors
  lib/api/       Api interface + supabaseApi.ts (real) + demoApi.ts (in-browser)
  context/       auth, social (requests + notifications), presence (heartbeat), toast
  components/    UI primitives, map (Leaflet), person card/sheet, safety actions
  pages/         Login, Signup, Forgot/Reset, Dashboard, Find, Map, Profile, Person, Chat, Admin, Terms/Privacy
supabase/
  migrations/    schema, RLS, RPCs
  seed.sql       generated demo students
  tests/         SQL test harness
e2e/             Playwright tests
```

## 8. Known limitations

- Browsers only send heartbeats while the app is open (web apps can't track location in the background); you disappear ~3 minutes after closing or backgrounding the tab. This is intentional for privacy.
- The map is polled, not pushed (privacy: no Realtime on `presence`): a delta every 20 s while visible (60 s when idle, none while hidden) and a full snapshot at least every 60 s. Someone who goes offline, hides or blocks you can therefore stay visible for up to ~60 s.
- `supabase/seed.sql` refuses to load unless `vl.allow_seed='yes'`; never load it into production.
- Sign-up errors raised by the database trigger surface as one generic message (Supabase hides trigger error text); the app pre-checks USN availability to give a specific message first.

## 9. Project docs
Plan: `plan.md`. Status: `tracker.md`. Full index: `docs/INDEX.md`.
