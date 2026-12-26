# Next ten tasks
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: owner   Answers: What happens next, and how is each one checked?\
Classification: internal\
Source of truth: `tracker.md` at the repository root (status lives there)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

| Order | Task | Who | Check |
|---|---|---|---|
| 1 | Commit and push the working tree | owner | clean status, CI green |
| 2 | Run `bash scripts/ops/preflight.sh` | owner | prints READY |
| 3 | Rotate the database password | owner | old one rejected |
| 4 | Take an encrypted dump and run the restore drill | owner | counts match |
| 5 | Ask counsel to review terms and privacy | owner | request sent |
| 6 | Ask the college for permission and a roster | owner | written reply |
| 7 | Apply with `connect.sh --from=20261124000000` | owner | launch audit passes |
| 8 | Deploy and check headers | owner | health check passes |
| 9 | Run the real-backend script (T-01) | owner, agent | every row passes |
| 10 | Add and drill two moderators | owner | drill sheet filled |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
