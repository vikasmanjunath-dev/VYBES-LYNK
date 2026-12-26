# How work is delivered
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: builder, coding agent   Answers: How does a change go from idea to live?\
Classification: internal\
Source of truth: [HOW_TO_ADD_A_FEATURE](engineering/HOW_TO_ADD_A_FEATURE.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

```mermaid
flowchart LR
  i[Idea] --> d{Needs owner decision?}
  d -- yes --> o[Decision] --> b
  d -- no --> b[Build with tests] --> v[verify, SQL, browser] --> r[Docs and ledger] --> owner[Owner commits] --> a[Apply and deploy]
```
Code is checked locally; only the owner commits, applies and deploys.

## Ready
Acceptance check written, dependencies met, one named owner.

## Done
Tests pass, translations present, docs and `tracker.md` updated with evidence, ledger lists the files.

## Who may do what
| Action | Agent | Owner |
|---|---|---|
| Edit code and docs, run local tests | yes | yes |
| Commit, push, open pull requests | no | yes |
| Run anything on the live database | only after the owner types "apply it" | yes |
| Handle passwords and keys | no | yes |

## Release order
Back up, apply migrations, run the launch audit, deploy, check health. Details in `RUNBOOK.md`.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
