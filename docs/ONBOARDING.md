# First day
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: new builder   Answers: How do I run it and make a first change?\
Classification: internal\
Source of truth: `package.json`, [FRONTEND_GUIDE](engineering/FRONTEND_GUIDE.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

## Run it without any account
```bash
npm ci
VITE_DEMO_MODE=true npm run dev
```
Demo data lives in the browser. Seeded sign-ins are in the demo guide.

## Checks
| Command | Proves |
|---|---|
| `npm run verify` | lint, docs, types, unit tests, build |
| `npm run test:sql` | migrations, rules and rollbacks on a local Postgres 16 |
| `npx playwright test` | screens in demo mode; about 15 minutes |

On macOS with Homebrew: `PGBIN=/opt/homebrew/opt/postgresql@16/bin LC_ALL=en_US.UTF-8 npm run test:sql`.

## Where things are
| Folder | Holds |
|---|---|
| `src/pages`, `src/components` | screens |
| `src/lib` | logic and the two backends |
| `supabase/` | migrations, rollbacks, tests, edge functions |
| `scripts/` | operations and generators |
| `docs/` | this suite; start at [INDEX](INDEX.md) |

## First change
Read `docs/INDEX.md`, pick an agent task in `tracker.md`, write the test, build, run the checks, update docs.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
