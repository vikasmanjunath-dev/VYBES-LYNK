# T-106: real-backend flow (T-01)
Run after T-104 and T-105, on the live URL. About 45 minutes, two phones or two browser profiles. Never paste passwords into chat or files.

## Set up
1. Two mailboxes you control on an allowed college domain.
2. Roster mode only: in the SQL editor, `select * from private.import_usn_roster('[{"usn":"<test USN A>"},{"usn":"<test USN B>"}]'::jsonb, 't01');` Expect `imported = 2, skipped = 0`.

## Steps (A and B are the two students)
| # | Do | Expect | OK? |
|---|---|---|---|
| 1 | A and B sign up | confirmation mail arrives; sign-in works | |
| 2 | A sends B a request, B accepts | both see the connection without reloading | |
| 3 | A and B chat, one photo each way | messages arrive live; photo opens | |
| 4 | Both go live on campus | each sees the other's pin; ghost removes it | |
| 5 | A creates a circle, B joins, both post | group messages arrive | |
| 6 | B reports A's message | moderator account sees the report | |
| 7 | A blocks B | neither can find or message the other | |
| 8 | B downloads their data | file holds B's records; no one else's private details | |
| 9 | Run `scripts/ops/storage-audit.sql` (before step 10, while photos exist) | no FAIL, no EMPTY for chat-media | |
| 10 | A and B delete their accounts | sign-in fails; chats gone for the other | |

## Finish
Remove the test roster rows: `delete from private.usn_roster where batch = 't01';`
Write each failure into `BUGS.md` (what you did, what you saw). Mark T-106 done in `tracker.md` only when every row passes.
