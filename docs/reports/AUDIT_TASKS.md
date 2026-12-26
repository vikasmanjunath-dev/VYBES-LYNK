# Audit of the documentation work (2026-12-23)
Scope: files this session produced. App code belongs to other live sessions and is out of scope.

| ID | Defect or task | Sev | State |
|---|---|---|---|
| A01 | `DOC_MAP.yml` says `docs_check.py --stale` exists; it does not | S2 | DONE |
| A02 | Header lines merge into one paragraph when rendered (no hard breaks) | S2 | DONE |
| A03 | Test count copied into ~65 headers, already stale (breaks one-source-of-truth) | S2 | DONE |
| A04 | "Source of truth" is the same generic text on product and legal docs | S3 | DONE |
| A05 | "Answers: What the title states" placeholder on unlisted docs | S3 | DONE |
| A06 | Double blank line left after inserted headers | S4 | DONE |
| A07 | Checker ignores anchors (#section) | S3 | DONE |
| A08 | Checker fence detection misses indented and ~~~ fences | S3 | DONE |
| A09 | Checker has no ID check (G2): duplicate or undefined US/CL/TR IDs | S3 | DONE |
| A10 | Checker has no guard against counts outside STATE (G6) | S3 | DONE |
| A11 | Checker has no tests | S2 | DONE |
| A12 | Story links are unread keyword matches; TR-04 may be false | S2 | DONE |
| A13 | TRACEABILITY omits newer specs (newtag, newconn, modallock, dialogtext) | S3 | DONE |
| A14 | STATE counts and tree state are out of date | S2 | DONE |
| A15 | Project notes and TESTING_STRATEGY hard-code a count that drifts | S3 | DONE |
| A16 | Run report gates overstate what was checked | S3 | DONE |
| A17 | Mermaid check was a one-off, not in the checker | S4 | DONE |
| A18 | Checker not wired into any npm script (package.json is shared: propose only) | S4 | DONE |

## Result (2026-12-23)
`python3 -m unittest discover -s tools`: 7 pass. `python3 tools/docs_check.py --strict`: 0 errors, 0 warnings. `npm test`: 696 pass. `tsc`: 0 errors.
A12: all five "no test found" stories have tests, so TR-04 is withdrawn.
A18: added as `npm run docs:audit` (owner approved); `docs:check` already existed (`scripts/ops/docs-check.mjs`) and is unchanged.
Still not verified: retrofitted document bodies against the code, Mermaid rendering, most per-story links.
Cited paths: every backticked repo path in docs exists, apart from 3 intentional placeholders (2026-12-23).

## Round 2 (2026-12-23): adversarial probe, 7 planted defects, 0 caught
| ID | Task | Sev | State |
|---|---|---|---|
| B01 | Links with a title are silently skipped | S1 | DONE |
| B02 | `<angle>` links with spaces are skipped | S2 | DONE |
| B03 | Reference-style link definitions unchecked | S2 | DONE |
| B04 | Wrong-case paths pass on macOS, break on GitHub/Linux | S2 | DONE |
| B05 | `%20` in links not decoded | S3 | DONE |
| B06 | `npm run <missing>` passes (G5) | S2 | DONE |
| B07 | Secret scan misses GitHub/AWS tokens, DB URLs, and root .md files | S1 | DONE |
| B08 | Run from another folder, it checks that folder | S1 | DONE |
| B09 | Zero documents found still passes | S1 | DONE |
| B10 | Unknown flag (`--strcit`) accepted, strict silently off | S1 | DONE |
| B11 | `--stale` uses mtime only, useless after bulk edits or a clone | S3 | DONE |
| B12 | Cited repo paths not checked | S2 | DONE |
| B13 | Cited `public.*` database names not checked | S2 | DONE |
| B14 | App routes cited in docs never compared with `App.tsx` | S3 | DONE |
| B15 | Unclosed code fence hides the rest of a file from every check | S2 | DONE |
| B16 | DOC_MAP globs matching nothing are silent | S3 | DONE |
| B17 | No test covers the command line | S3 | DONE |
| B18 | CI does not run `docs:audit` | S3 | DONE |
| B19 | Cited `VITE_*` names not checked | S3 | DONE |

Result: 14 checker tests pass; `docs:audit` is clean locally and in a simulated clean checkout; added as a CI step (not yet run on GitHub).
B14 was a one-off comparison (all cited routes exist), not automated. The same sweep found `profile_privacy` in DECISIONS.md; the table is `profile_private` (fixed).
Not covered: whether prose describes behaviour correctly; Mermaid rendering; bare (unprefixed) database names.

## Round 3 (2026-12-23): demo no-USN and appeals
| ID | Task | Sev | State |
|---|---|---|---|
| E01 | Demo data export lacks `decided_at` and `decision_note` for appeals | S3 | DONE |
| E02 | Demo appeal queue has no 50-row limit | S4 | DONE |
| E03 | Appeal errors mislead live users ("hourly limit" for 2 a week; "Pick one of the options") | S2 | DONE |
| E04 | After adding a USN the moderator request still sends reason `no_usn` | S2 | DONE |
| E05 | No test for the appeal form: pending, upheld with note, errors | S3 | DONE |
| E06 | Verification queue never audited with a row (name link changed) | S3 | DONE |
| E07 | Full browser suite not run since these changes | S2 | DONE |
| E08 | Moderators cannot type a decision note, though the API and student view support it | S3 | DONE (F04) |
| E09 | "Show my USN" toggle is offered to students with no USN (harmless, nothing is shared) | S4 | PROPOSED |

## Round 4 (2026-12-23): leftovers of round 3
| ID | Task | Sev | State |
|---|---|---|---|
| F01 | Translation review sheet lacks the two new appeal strings | S3 | DONE |
| F02 | `updates-ledger.txt` misses files changed in rounds 3 and 4 | S3 | DONE |
| F03 | `verifyqueue` spec accepts any "waiting/pending/sent" text | S4 | DONE |
| F04 | Moderators cannot type a decision note (was E08) | S3 | DONE |
| F05 | Second moderator deciding an appeal sees "Pick one of the options" | S2 | DONE |
| F06 | Verification queue may have the same stale-decision message | S3 | DONE |

Verification (2026-12-23): 715 unit, lint, tsc. Full e2e on the round-3 build: 143/144; language (dark) hit the 90 s timeout and passed on re-run with appeals and verifyqueue on the final build (7/7). E09 stays proposed.
