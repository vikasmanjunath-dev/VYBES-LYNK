# Status by module
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: owner, tester   Answers: What is built, tested and still unproven?\
Classification: internal\
Source of truth: [TRACEABILITY](TRACEABILITY.md), [REQUIREMENTS](reference/REQUIREMENTS.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

Status words: Built, Unit-tested, Seen working, Verified. Nothing is "Seen working" or "Verified": no run on the live project or a real phone is recorded.

| Module | State | Next proof needed |
|---|---|---|
| Accounts and verification | Unit-tested | real sign-up mail, roster, Google sign-in |
| Discovery and connections | Unit-tested | real backend two-account run |
| Map and presence | Unit-tested | campus boundary walk, real phones |
| Chat and group chat | Unit-tested | live updates on the hosted service |
| Circles, team-ups, events, boards | Unit-tested | real backend run |
| Study, timetable, free right now | Unit-tested | real timetables shared by students |
| Campus feed | Unit-tested, off by default | decision to open |
| Safety and moderation | Unit-tested | moderator drill |
| Report alert to moderators | Unit-tested in SQL | push set up and seen on a phone |
| Privacy (export, delete) | Unit-tested | live deletion including storage |
| Multi-campus and monitoring | Unit-tested | second campus not started |
| Mobile app and push | Built | NOT VERIFIED on any device |

## Known limits
Module level only; single requirements are not mapped to single tests.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
