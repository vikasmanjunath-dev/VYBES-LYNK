# User stories and acceptance criteria (Given / When / Then)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Given/When/Then stories across modules\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

IDs link to module PRDs. "Given" always assumes a verified, logged-in student unless stated.

## Accounts
- **US-ACC-1** Given I use a non-allowed e-mail domain, when I submit sign-up, then I see one generic failure and no account exists.
- **US-ACC-2** Given I am a first-year with no USN and the mode allows it, when I sign up without USN, then I can use the app and I am prompted to add the USN later.
- **US-ACC-3** Given I upload an ID photo, when a moderator approves, then my level becomes `moderator` and the photo is deleted.
- **US-ACC-4** Given I am banned, when I try to sign up again with the same USN, then sign-up is refused generically.

## Discovery and connections
- **US-DIS-1** When I filter by branch ECE and interest "Football", then I only see matching, visible people.
- **US-DIS-2** Given someone declined me, when I try again within 24 h, then I see the cooldown message.
- **US-DIS-3** Given we share two interests and a circle, when suggestions load, then the card shows chips for exactly those facts.
- **US-DIS-4** Given I blocked X, when X searches for me, then I do not appear.

## Map
- **US-MAP-1** Given I have not consented, when I tap Go live, then I see the consent dialog before any location is sent.
- **US-MAP-2** Given I chose 1 hour, when 61 minutes pass, then I am no longer live and my coordinates are cleared.
- **US-MAP-3** Given I am a stranger to Y, when Y views the map, then my pin is on the coarse grid, not exact.
- **US-MAP-4** Given I am outside the campus box, when I go live, then I see the outside-campus message.

## Chat and safety share
- **US-CHT-1** Given we are connected, when I send a photo, then it is compressed and the other person can open it; moderators can open it only through a report.
- **US-CHT-2** When I enter "call 9876543210" as the meet-up place, then the form refuses it with the contact-details message.
- **US-CHT-3** When I share the meet-up note, then it contains first name, place, return time and no surname or digits beyond the time.

## Circles and group chat
- **US-CIR-1** When I create a fourth circle, then I see the limit message.
- **US-CIR-2** Given I muted a circle, when a message arrives, then I get no push but the unread badge updates.

## Team-ups, study, timetable
- **US-TUP-1** Given I am accepted, when I open the team-up, then I can see other accepted members.
- **US-STU-1** When I start a 50+10 room, then every member sees the same remaining time.
- **US-TTB-1** Given I did not opt in to sharing, when a friend asks for overlap, then they get a "not shared" result and see none of my classes.

## Events
- **US-EVT-1** Given the event is full, when I tap going, then I join the waitlist and am promoted when a seat opens.
- **US-EVT-2** Given I am the host, when I open attendance, then I see counts only.
- **US-EVT-3** When I check in with the host's QR code, then my check-in count increases and my badge progresses.

## Boards and career
- **US-BRD-1** When I post an internship with "pay Rs 500 to apply", then it is refused as a scam risk.
- **US-BRD-2** Given I am unverified, when I post an internship opening, then I am asked to verify first.
- **US-BRD-3** Given I am year 2, when I post a mentor offer, then it is refused.

## Feed
- **US-FED-1** When I post a confession, then it is pending and invisible to others until approved.
- **US-FED-2** When I vote in a poll, then I see results and cannot vote again.

## Profile and privacy
- **US-PRO-1** When I download my data, then I get my own data only.
- **US-PRO-2** When I delete my account, then my profile, chats and posts disappear and my files are queued for purge.

## Moderation
- **US-MOD-1** When I suspend a user for 7 days, then they disappear everywhere and cannot post; they can still delete their account.
- **US-MOD-2** When I look up a confession author, then I must enter a reason and the look-up is logged.

## Recent additions
- Given unread messages, when I open a chat, then a "New messages" line shows where I left off.
- Given I scrolled up, when messages arrive, then the jump button shows how many.
- Given I am a campus moderator, when another campus has a report, then I cannot see or act on it.
- Given I half-wrote a story, when I close and reopen the composer, then the text is there; a confession is not.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
