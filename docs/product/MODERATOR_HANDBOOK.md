# Moderator handbook

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: How moderators work the queues\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

For Vishwas, Yogesh and any future moderator. Operational detail: `docs/ops/MODERATION.md`, `ONCALL.md`, `INCIDENT_RESPONSE.md`.

## 1. Access
Open the app, Profile -> Moderation (`/admin`). Access exists only if your user id is in `private.admins`. Never share your login. Admins cannot be sanctioned from the UI.

## 2. Principles
1. **Safety first, then fairness.** Stalking and threats are urgent.
2. **Least action that works.** Dismiss < warn < suspend < ban.
3. **Evidence before action.** Read the report, the content and history.
4. **Privacy.** Open ID photos and look up confession authors only when needed, always with a reason. Both are logged.
5. **Be consistent.** Use the same standard for friends and strangers.
6. **Write a note.** Internal notes help the next moderator and appeals.

## 3. Queues and how to work them

| Queue | What you see | Typical actions | Target |
|---|---|---|---|
| People | Reports with category, count of different reporters | dismiss, warn, suspend (days), ban, remove photo, restore | stalking 24 h, others 72 h |
| Verification | ID photo request with name and college | approve or reject with note | 48 h |
| Appeals | Sanctioned student's message | uphold or reverse | 72 h |
| Circles, Team-ups, Events, Boards | Reported content | hide, restore, dismiss | 72 h |
| Feed | Pending confessions; reported posts | approve, reject, remove, dismiss | confessions within 6 h |
| Insights | Usage and errors | read only | weekly review |

## 4. Decision guide

| Situation | Suggested action |
|---|---|
| First minor rude message | Dismiss or warn |
| Repeated unwanted contact after block | Suspend 7-30 days, escalate if stalking |
| Threats, sexual harassment, doxxing | Ban, preserve evidence, tell the owner |
| Fake account or impersonation | Ban, remove photo |
| Scam board post (fees, links) | Hide, warn author; ban for repeats |
| Confession naming a person harmfully | Reject or remove; consider look-up if reported and serious |
| Abusive report (false, retaliation) | Dismiss; warn reporter if repeated |

## 5. ID photo review
Check that the face matches the profile photo and the card shows the college and a name matching the profile. Ignore everything else on the card. Approve or reject; the photo is deleted immediately. If unsure, reject with a note asking for a clearer photo.

## 6. Confession author look-up
Only for a **reported** confession, only when a safety decision depends on it. Enter a specific written reason. Do not share the result outside the moderation team and owner.

## 7. Communicating
Sanctioned users see a warning/sanction message and can appeal. Reporters see only "reviewed, no action" or "reviewed, action taken". Do not reveal who reported whom.

## 8. Escalation
Immediate danger or crime -> owner and campus security/police per `INCIDENT_RESPONSE.md`. Legal or media requests -> owner, never reply yourself.

## 9. Self-care and handover
Rotate heavy queues; log hours; use the on-call sheet (`ONCALL.md`).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
