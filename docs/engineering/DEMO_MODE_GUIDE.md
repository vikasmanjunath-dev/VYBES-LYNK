# Demo mode guide

## What it is
When `VITE_SUPABASE_URL` and key are empty (or `VITE_DEMO_MODE=true`), `lib/api/index.ts` exports `demoApi`. All data is in the browser: 30 seeded students (`src/demo/students.json`), localStorage persistence, and cross-tab sharing so two tabs behave like two phones.

## Seeded accounts (password `Vybes@123`)
`aarav.joshi1@college.edu`, `ananya.kulkarni2@college.edu` (year 4), `vihaan.menon3@college.edu` (year 4), `diya.rao4@college.edu` (year 1), moderator `admin@college.edu`.

## Storage keys
Main store plus `vl-demo-verif`, `vl-demo-feed`, `vl-demo-study`, `vl-demo-monitor`; per-device flags `vl-digest-seen:<user>`, `vl-meetup-<user>-<day>`. `resetDemoData()` clears the demo keys.

## Fidelity rules
- Demo code must apply the same rules, limits and error codes as the SQL (`demoBoards`, `demoFeed`, `demoStudy`, `demoMonitor`, ...). When SQL changes, change the demo twin and its test.
- Time-dependent behaviour (timers, expiry) uses `Date.now()` so tests can use fake timers.
- Demo cannot prove RLS, storage policies, Realtime or push; those are covered by SQL tests and staging.

## Resetting
Clear site data, or call `resetDemoData()` in tests; Playwright creates a fresh context per test.

## Use in e2e
Playwright builds the app in demo mode and uses helpers `login`, `newCtx`, `SCHEMES`. Seeded people are connected by tests via the UI (Find -> Connect -> Accept).

## Group chat
Messages and read marks persist in `vl-demo-group`, so two tabs share them and unread counts work. Photos, mutes and push tokens stay in memory.
