# Backup and disaster recovery
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: operator   Reader: operator   Answers: How do we get the data back?\
Classification: internal\
Source of truth: `scripts/backup/`, `RUNBOOK.md`\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

**State: no backup of live data has been taken and no restore has been run on hosted data.**

## What is at risk
Accounts, connections, messages, circles, events, moderation history and files in storage. The dump covers application data and sign-ins. **It does not include storage files** (photos) or **Vault**, where the USN pepper is kept. No script copies either. Without the same pepper, stored USN hashes, the roster and ban records stop matching after a restore into a new project: a P0 gap. The owner should keep a copy of the pepper in a password manager, apart from the dumps.

## Procedure
1. `SOURCE_DB_URL=... BACKUP_PASSPHRASE=... bash scripts/backup/backup.sh` (encrypted dump; Postgres client at least as new as the server). Keep the passphrase apart from the dump.
2. `TARGET_DB_URL=... BACKUP_PASSPHRASE=... bash scripts/backup/restore-drill.sh <dump file>` into a scratch project; record the time. The script headers list the exact variables.
3. Keep the dump outside the laptop and outside iCloud Desktop sync.

## When
Before every migration, then weekly until a paid plan gives daily backups.

## Restore order
```mermaid
flowchart LR
  a[Stop writes] --> b[Restore into scratch] --> c[Check counts] --> d[Copy rows or switch] --> e[Run launch audit]
```
Restore beside the live project first, then move data across.

## Scenarios
| Event | First move |
|---|---|
| Migration fails | nothing from that file is kept; fix, rerun with `--from` |
| Wrong data change | restore to scratch, copy affected rows |
| Project deleted | new project, apply migrations, restore dump, set secrets again; **the original pepper must be put back in Vault** |
| Leaked password | rotate in the provider dashboard, then check logs |

## Known limits
Recovery targets are proposals until a drill is timed.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
