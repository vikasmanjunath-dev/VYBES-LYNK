# Incident response (Doc-01)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: What do we do during an incident?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Short version of what to do; the situation table is in `RUNBOOK.md` 4. Contacts: `ONCALL.md`.

## Steps
1. **Declare** it: severity (`ONCALL.md`), one named incident lead, start the log (time, what is known, who did what; plain text, no personal data).
2. **Contain** first, investigate second. Examples: disable sign-ups (Auth settings); roll the frontend back (Vercel previous deployment); for a policy / RLS fault, apply the matching `supabase/rollbacks/*.down.sql` after a backup, or turn the feature off through `private.config` where it has a switch; revoke a leaked key and issue a new one.
3. **Assess exposure**: which tables / people; from when to when; was it read or only readable. Evidence: Supabase API and auth logs (retention depends on the plan - **NOT VERIFIED**), the report rows (`resolved_by`, `resolved_at`) for moderation actions; there is no general audit log of data reads.
4. **Notify**: product owner immediately. If personal data may have been accessed by someone who should not have it, counsel decides on notifying affected students and the **Data Protection Board of India** under the DPDP Act, 2023 (breach intimation; **counsel to confirm the duty, deadline and format**). Do not guess the deadline here.
5. **Recover and verify**: fix forward with a migration + test that reproduces the fault; run `npm run test:sql`; confirm with the health check.
6. **Review** within 5 working days: timeline, cause, what detected it, what would have detected it sooner; add the missing test or alert; update the runbook.

## Incident log template
| Time (IST) | Event / decision | By | Evidence (log line, query result, screenshot path) |
|---|---|---|---|

## Do not
Paste personal data, keys or the USN pepper into chat tools; "fix" production data by hand without a backup; delete logs.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
