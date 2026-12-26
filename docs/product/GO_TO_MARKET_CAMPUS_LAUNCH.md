# Go-to-market and campus launch plan

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Positioning, phases, channels, checklist\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Companion to `docs/ops/CAMPUS_LAUNCH.md` (operations) and the project's `campus-launch-guide.md`.

## 1. Positioning
"The campus-only app to find your people." For students who want friends and teammates beyond their section. Not a dating app; not a public social network; verified students only.

## 2. Pillars of the message
1. **Find your people** (interests, vibes, cross-branch).
2. **Do things** (events, study rooms, team-ups, boards).
3. **Safe by design** (verified, location off by default, block/report, no tracking).

## 3. Launch phases
| Phase | Duration | Goal | Actions |
|---|---|---|---|
| 0. Prep | 2 weeks | Ready | Apply migrations, import roster, create moderators, staging run, legal pack, test with 10 friends on real phones |
| 1. Seed | 2 weeks | 100 verified students | One batch (for example 2nd-year CSE), class representatives as champions, QR join poster (`/join`) in the lab |
| 2. Clubs | 4 weeks | 10 official circles, 5 events | Onboard club leads, official badge, event QR check-in at the first fest |
| 3. Campus | 4 weeks | 1,000+ | Orientation talks, posters at canteen and library, Instagram reels by champions |
| 4. Habit | ongoing | Weekly use | Daily prompt, polls, placement boards in season, exam-time study rooms |

## 4. Channels (no paid ads)
Class WhatsApp groups (share link, not scraping), posters with QR, club announcements, faculty mentor endorsement, college social media, orientation week stall.

## 5. Champion programme
Per branch 2 volunteers; give a short training (privacy, how to report) and a one-page FAQ (`FAQ_STUDENTS.md`). No monetary rewards; recognition via official circle badge.

## 6. Launch checklist
- [ ] Roster imported (`npm run roster:sql`), config SQL applied (`npm run config:sql`).
- [ ] Custom SMTP working; confirmation e-mail arrives within a minute.
- [ ] Moderators trained; `docs/ops/ONCALL.md` shared.
- [ ] Safety page contact set; grievance officer named.
- [ ] Uptime alert reaches a phone.
- [ ] Poster printed; link and QR tested on 3 phone models.
- [ ] Rollback plan understood (`RUNBOOK.md`).

## 7. Risks at launch
Empty-room effect (mitigate with batch seeding), moderation backlog (cap daily invites), e-mail deliverability, campus Wi-Fi restrictions on map tiles, rumour about "tracking" (publish the privacy summary, show Ghost mode).

## 8. Success review at day 30
Compare KPIs in `METRICS_AND_ANALYTICS.md`; list top 5 reports by category; collect 10 student interviews; decide on opening to the next batch.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
