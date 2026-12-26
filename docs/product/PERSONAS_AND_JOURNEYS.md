# Personas and user journeys

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Who the users are and their key journeys\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## Personas

### P-A. Aarav, 2nd-year CSE (the connector)
- **Context:** hostel resident, knows his section only, wants a project team and gym partner.
- **Goals:** meet people across branches; join a hackathon team.
- **Frustrations:** WhatsApp groups are noisy; no way to see who shares interests.
- **Uses:** Find, Vibe quiz, Team-ups, Circles (Gaming, Fitness), Events.

### P-B. Ananya, 4th-year ECE (the mentor)
- **Context:** placement season; wants to help juniors and find referrals.
- **Goals:** offer mentoring, share interview experiences, find internships.
- **Uses:** Boards (mentor offer, interview, internship, referral), Study rooms, Timetable overlap with mentees.
- **Needs:** safe contact (no phone numbers in posts), trust signals (verified mark).

### P-C. Diya, 1st-year ISE (the newcomer)
- **Context:** first month, may not have a USN yet (year-1 no-USN path).
- **Goals:** find people who love the same things; avoid awkward cold messages.
- **Uses:** Onboarding, Vibe quiz, icebreakers, suggestions, events.
- **Needs:** low pressure, clear privacy controls (ghost mode, visibility).

### P-D. Vihaan, club organiser
- **Goals:** publicise an event, cap attendance, check people in, see turnout.
- **Uses:** Events (capacity, waitlist, QR check-in, organiser stats), official club circle, feed polls.

### P-E. Vishwas / Yogesh, moderators
- **Goals:** clear the queue fast, decide fairly, leave an audit trail.
- **Uses:** Admin (reports, appeals, verification, feed, boards), Insights.

### P-F. Owner/operator (Vikas)
- **Goals:** safe launch, low cost, legal comfort, measurable usage.
- **Uses:** Insights, deploy scripts, runbooks, config SQL.

## Journeys

### J1. First session (newcomer)
1. Opens join link or QR poster -> `/signup` (college e-mail, USN, password, 18+ and terms) or Google sign-in.
2. Confirms e-mail -> `/onboarding` (photo, branch, year, interests, vibes).
3. Optional Vibe quiz -> archetype on profile.
4. Dashboard shows "For you" suggestions with reason chips.
5. Sends first connection request (limit 20/hour) -> pending state.
6. Receives acceptance -> chat opens with three icebreakers.

### J2. Go live and meet
1. Map tab -> consent dialog -> "Go live" (choose 15 min to 4 h or until stopped).
2. Pins appear (connections exact, strangers on coarse grid). Busy areas list shows counts.
3. Taps a pin -> person sheet -> message or connect.
4. Before meeting: chat header shield -> "Share this meet-up" -> note sent via own messaging app.
5. Afterwards: "Share I am safe".

### J3. Study team and timetable overlap
1. Posts a team-up ("need 2 for DSA project") or joins a study room (shared timer).
2. Adds class timetable and opts in to sharing; opens overlap with a connection to see common free windows.
3. Starts a 50+10 room; others join; room closes after 4 h.

### J4. Organise an event
1. Creates event (capacity 50, venue in words) -> Events list and Calendar.
2. People mark going; extras go to the waitlist; host sees counts only.
3. At the event: host shows QR; attendees check in with code; organiser stats update.
4. Report or cancel flows available to host.

### J5. Placement season
1. Senior posts "interview experience" (no contact info allowed) -> board expires in 7-30 days.
2. Junior asks for a mentor -> mentor matches suggested by branch and subject.
3. Internship post requires verification (`verify_first`) and passes scam screening (`scam_risk`).

### J6. Confession and report
1. Student posts anonymous confession (account over 24 h) -> pending.
2. Moderator approves or rejects; approved confession shows for 7 days.
3. If reported, moderator may look up the author with a written reason; the look-up is logged.

### J7. Harassment response
1. Student blocks the person (hides both ways, removes connection).
2. Reports with category (stalking prioritised).
3. Moderator acts (warn, suspend, ban, remove photo); reporter sees only "action taken".
4. Sanctioned user may appeal; moderator decides in the appeals queue.

### J8. Leaving
1. Profile -> Download my data (JSON export) -> Delete account.
2. All tables cascade; storage files are purged by the purge function; banned-user USN hash stays only for ban evasion control.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
