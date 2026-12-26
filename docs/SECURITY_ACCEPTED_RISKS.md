# Accepted security risks (S-10)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: Which security risks are accepted, and why?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Last reviewed: 2026-11-10 (re-check on every dependency update and at least quarterly). Owner: [OWNER: engineering lead].

## Shipped code: nothing open
`npm audit --omit=dev --audit-level=high` -> **0 vulnerabilities** (this is the CI gate). The licence check (`npm run licenses:check`) finds no unknown or copyleft package among the 41 that ship.

## Development tooling: 15 advisories (13 moderate, 2 low), none of it reaches users
`npm audit` (full tree) reports advisories only in packages used at build / lint time. They are **not** in the browser bundle or the service worker.

| Chain | Advisory | Why it is accepted | Fix path |
|---|---|---|---|
| `eslint` 10 -> `@eslint/config-array`, `minimatch` | minimatch denial of service through pathological glob patterns | the glob patterns come from our own `eslint.config`, never from outside input | npm's suggested "fix" is a **downgrade** of eslint / typescript-eslint; wait for a patched release, Dependabot will propose it |
| `typescript-eslint` -> `@typescript-eslint/*` -> `minimatch` | same | same | same |
| `vite-plugin-pwa` -> `workbox-build` -> `glob`, `@rollup/plugin-node-resolve` -> `deepmerge` | `glob` signal-cancellation bypass (moderate); `deepmerge` prototype poisoning in `mergeObject()` (low) | runs once at build time on our own configuration, on a CI runner with no secrets beyond the build's public env | same |

Conditions under which this is **no longer acceptable**: a patched version exists (then update), an advisory is rated high / critical, a vulnerable package starts to run on untrusted input, or any of them appears in `npm audit --omit=dev`.

## Not a dependency issue, but accepted for now
- **Public avatar bucket.** Photos are public-by-URL (unguessable path under the owner's id) so they work in `<img>`; deleting an account queues their removal. Switching to signed URLs is a bigger change; revisit if photos become more sensitive.
- **Default USN verification is a roster, not government ID.** A student who is on the roster but not the person at the keyboard can still sign up with a college mailbox they control; mailbox mode adds proof of mailbox. See `DECISIONS.md` (S-04).
- **Insider scraping with several accounts.** Search limits (`private.config`) slow one account to about a third of the campus per hour; they do not stop many accounts. Each account needs a verified USN.

- **Push can send a notification twice** (2026-12-07): `push_claim` takes no lease, so two overlapping runs of the push function could both send a queued row (3 attempts max). Accepted for the pilot (about 180 students, short runs). Revisit if duplicates are reported: add a claimed-at column and skip rows claimed in the last 2 minutes.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
