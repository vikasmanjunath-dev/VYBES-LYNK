# FEATURES_101: 101 new capabilities

Version: 1.0\
Owner: product owner\
Classification: internal\
Current as of: 2026-12-27

Version 1.0, 2026-12-27. Capabilities not in the product today (screen improvements are tracked separately in IDEAS.md). Tier 1 = build first. Size S < 1 h, M 1-3 h, L = needs SQL. "Stored": n = nothing kept, y-device = this device only, y-server = database. No third-party services, no tracking, no rankings. Build specs: [FEATURES_SPEC](../engineering/FEATURES_SPEC.md).

| ID | What the student sees | Tier | Size | Stored | Acceptance |
|---|---|---|---|---|---|
| | **Study and exams** | | | | |
| N-001 | An attendance tracker: per subject, mark attended/missed, see the percentage against the college minimum | 1 | S | y-device | Adding 8 of 10 shows 80%; minimum is editable (default 85); survives reload |
| N-002 | "How many can I skip / must I attend" line under every subject | 1 | S | n | 8/10 at 75% says can miss 0 ; 9/10 says can miss 2; below minimum says attend N in a row |
| N-003 | An internal-marks calculator: enter CIE tests and assignments, see the CIE total and the SEE marks needed to pass or hit a grade | 1 | S | y-device | CIE 30/50 shows SEE needed for pass and each grade; impossible grades say so |
| N-004 | An SGPA calculator from credits and grade points | 1 | S | y-device | Credits 4,3 with grades 9,8 gives 8.57 |
| N-005 | A CGPA tracker across semesters with target: the SGPA needed in remaining semesters | 1 | S | y-device | Past semesters and target give the needed average, "not reachable" above 10 |
| N-006 | Exam countdown: add exams with date, see days left, nearest first | 1 | S | y-device | Past exams drop to a Done list; today says Today |
| N-007 | A syllabus checklist per subject by module, with percentage covered | 1 | S | y-device | Ticking 2 of 5 modules shows 40% |
| N-008 | A spaced revision plan: given exam date and modules, a day-by-day list | 1 | M | y-device | Plan covers every module at least once before the date, last day is revision only |
| N-009 | Flashcard decks with a simple repeat-the-ones-I-missed review | 1 | M | y-device | Missed cards return in the same session; counts shown |
| N-010 | An assignment and lab-record due list with done ticks and overdue mark | 1 | S | y-device | Overdue items are labelled in words; done items sink |
| N-011 | A personal to-do list with today and later | 2 | S | y-device | Add, tick, delete with undo |
| N-012 | A focus timer for studying alone with a daily minutes total (no one else sees it) | 2 | S | y-device | 25 minutes finished adds 25; leaving early adds elapsed whole minutes |
| N-013 | A weekly self-study planner that fills the free gaps of my own timetable with subjects | 2 | M | y-device | Never places study inside a class slot |
| N-014 | A backlog (arrear) tracker with attempts and next exam date | 2 | S | y-device | Cleared subjects move out of the active list |
| N-015 | A grade scale reference with marks-to-grade lookup | 2 | S | n | Entering 72 shows its grade and point |
| N-016 | Quick class notes per subject, text only, searchable | 2 | M | y-device | Search matches title and body |
| N-017 | Export my notes and checklists to a text file | 2 | S | n | File contains every note with subject headings |
| N-018 | A lab/viva question bank I write myself, with random practice | 3 | S | y-device | Random never repeats until all shown |
| N-019 | Share a flashcard deck or checklist as a code another student can import (no server) | 2 | M | n | Exported text imports to an identical deck; bad text is refused |
| N-020 | Exam-day checklist (hall ticket, ID, pens) that resets per exam | 2 | S | y-device | Items reset for a new exam |
| | **Today and time** | | | | |
| N-021 | A "Today" screen: my classes now and next, assignments due, exams soon, events I am going to | 1 | M | n | Order is by time; empty day says so |
| N-022 | A next-class countdown with room label I typed | 1 | S | y-device | During a class shows "ends in"; after last shows tomorrow's first |
| N-023 | Add my classes and exams to the phone calendar as an .ics with weekly repeat | 1 | S | n | Imports as weekly events starting next occurrence |
| N-024 | A college holiday and academic-date list I can add to, with days-until | 2 | S | y-device | Next date shown first |
| N-025 | A clash checker: before RSVP, warn when an event overlaps my class or exam | 1 | S | n | Event during a class shows a warning; RSVP still allowed |
| N-026 | A semester progress bar: weeks done and remaining | 2 | S | y-device | Start and end dates give week n of N |
| N-027 | A week-at-a-glance grid of classes plus events I joined | 2 | M | n | Scrolls inside itself at 360 px; has a list alternative for screen readers |
| N-028 | A shareable free-slots text ("I am free Tue 2-4") built from my timetable | 1 | S | n | Matches freeWindows of my slots; shares via share sheet |
| N-029 | A leave planner: pick dates and see each subject's attendance afterwards | 1 | M | n | Uses timetable weekdays mapped to subjects; shows any that fall under minimum |
| N-030 | Morning plan summary that I can copy | 3 | S | n | Lists today's classes and dues |
| | **Money (no payments)** | | | | |
| N-031 | A monthly budget with spend log and what is left per day | 1 | S | y-device | Budget 3000, spent 1000 with 10 days left shows 200 a day |
| N-032 | A bill splitter for canteen or trips, equal or custom, copy the result | 1 | S | n | Shares add to the total exactly (paise rounding) |
| N-033 | A lent-and-borrowed notebook with settled ticks | 2 | S | y-device | Net per name shown; no one else is notified |
| N-034 | A fee and scholarship deadline list with required documents checklist | 1 | S | y-device | Overdue labelled; documents tick individually |
| N-035 | Spend by category summary for the month | 2 | S | n | Totals equal the log |
| N-036 | A savings goal jar | 3 | S | y-device | Progress caps at 100% |
| N-037 | A trip cost planner: fuel or fare per head | 3 | S | n | Per head times people is at least the total |
| | **Commute and campus** | | | | |
| N-038 | My bus and shuttle timings: save routes and times, see the next one | 1 | S | y-device | After the last bus says first one tomorrow |
| N-039 | "Leave by" time from my first class and my travel minutes | 1 | S | y-device | 9:00 class with 45 minutes gives 8:15 |
| N-040 | A room and lab locator list I maintain (block, floor, note) | 2 | S | y-device | Search by name |
| N-041 | A campus contacts card: security, medical, office numbers I save, tap to call | 2 | S | y-device | tel: links; nothing preset that is unverified |
| N-042 | National and campus emergency numbers, always available offline | 1 | S | n | 112, 181, 1091, 14416 (Tele-MANAS), 1800-180-5522 (anti-ragging) with tap to call |
| N-043 | A canteen menu favourites and price memo | 3 | S | y-device | Totals a picked tray |
| N-044 | A library due-date tracker with fine estimate | 2 | S | y-device | Fine = days late x rate entered |
| N-045 | A hostel/PG packing and gate-time checklist | 3 | S | y-device | Reusable lists |
| N-046 | A print-and-stationery errand list | 3 | S | y-device | Tick and clear |
| | **Career** | | | | |
| N-047 | A placement and internship application tracker with stage and next date | 1 | M | y-device | Stages move; upcoming dates listed first |
| N-048 | A resume builder that makes a one-page printable resume from my profile and entries | 1 | M | y-device | Print view has no app chrome; nothing uploaded |
| N-049 | A skills and certificates log with links | 2 | S | y-device | Only https links open |
| N-050 | An eligibility checker: my CGPA and backlogs against a company's criteria I enter | 1 | S | n | Says eligible or which rule fails |
| N-051 | Interview practice: a question deck with a timer and my notes | 2 | M | y-device | Timer stops at set length |
| N-052 | An aptitude mental-maths drill with my own best score | 2 | M | y-device | Questions have one correct answer; score is private |
| N-053 | A coding-practice streak log I fill myself | 3 | S | y-device | Streak breaks after a missed day |
| N-054 | A project portfolio list with a shareable text summary | 2 | S | y-device | Summary includes only chosen items |
| N-055 | An elevator-pitch and cold-message drafter from templates | 2 | S | n | Placeholders filled from profile; editable |
| N-056 | An activity-points log (AICTE 100 points) with progress | 1 | S | y-device | Sum by activity; shows remaining to 100 |
| N-057 | A semester goals page with check-ins | 2 | S | y-device | Goals tick; past semesters kept |
| N-058 | A campus-to-career roadmap checklist by year of study | 3 | S | y-device | List matches the user's year |
| | **Wellbeing (private to me)** | | | | |
| N-059 | A private mood check-in with a 30-day strip | 2 | S | y-device | Never sent anywhere; erasable |
| N-060 | A guided breathing timer | 2 | S | n | Honours reduced motion with text only |
| N-061 | A sleep and water log | 3 | S | y-device | Week totals |
| N-062 | A habit tracker with streaks | 2 | S | y-device | Streak counts consecutive days |
| N-063 | A private journal with a device passcode screen | 3 | M | y-device | States plainly it is not encryption |
| N-064 | A break reminder while the focus timer runs | 3 | S | n | Banner after each block |
| N-065 | A help-and-support page: counsellor, helplines, what to do about ragging or harassment | 1 | S | n | Reachable in two taps; works offline |
| N-066 | A "walk me home" checklist and message I can send myself to a trusted contact | 1 | S | y-device | Opens share sheet; no location is collected |
| N-067 | A fake-call screen to step out of an uncomfortable situation | 3 | M | n | Clearly dismissible |
| N-068 | A first-week newcomer guide with tickable steps | 1 | S | y-device | Steps link to real screens |
| | **Small utilities** | | | | |
| N-069 | A unit and number-base converter for labs | 2 | S | n | Binary 1010 = 10 |
| N-070 | A scientific calculator | 3 | M | n | No eval; errors shown |
| N-071 | A percentage and aggregate calculator for forms (CGPA to percentage) | 1 | S | n | VTU rule (CGPA-0.75)x10 shown with the formula |
| N-072 | A stopwatch and lap timer for labs and sports | 3 | S | n | Laps kept until reset |
| N-073 | A random picker for teams, turns and "who presents first" | 2 | S | n | Every name used once; groups differ by at most one |
| N-074 | A dice and coin for quick decisions | 3 | S | n | Result announced to screen readers |
| N-075 | A tournament bracket maker for informal games | 3 | M | y-device | Byes handled for non powers of two |
| N-076 | A scoreboard for two or more teams | 3 | S | y-device | Undo last point |
| N-077 | A word and character counter for abstracts | 2 | S | n | Counts Kannada and Hindi words |
| N-078 | A citation formatter (IEEE, APA) from fields | 2 | M | n | Matches the chosen style for book, paper, web |
| N-079 | A QR maker for my own text or link | 2 | S | n | Uses the existing encoder; refuses over-long text |
| N-080 | A presentation timer with colour and word cues | 2 | S | n | Cue at 75% and 100% |
| | **Clubs and groups (some need server)** | | | | |
| N-081 | Meeting minutes and action items for my club role, shared as text | 2 | M | y-device | Export lists owners and dates |
| N-082 | An event budget and checklist planner for organisers | 2 | M | y-device | Totals planned against spent |
| N-083 | A printable event poster with QR from an event I host | 2 | M | n | Poster carries no check-in code |
| N-084 | A certificate-of-participation printable for events I host (names typed by me) | 3 | M | n | Nothing uploaded |
| N-085 | A volunteer duty roster builder | 3 | M | y-device | No one is assigned two slots at once |
| N-086 | A circle shared task list | 3 | L | y-server | Members only; throttled; removed with the circle |
| N-087 | A circle shared calendar of dates | 3 | L | y-server | Members only; included in export |
| N-088 | A circle pinned resource links shelf | 3 | M | y-server | https only; owner or mod can remove; report goes to moderators |
| N-089 | A team-up checklist visible to the accepted team | 3 | L | y-server | Team only |
| N-090 | A group date poll to pick a meeting time | 3 | L | y-server | Members only; names visible only inside the group |
| | **Data and help** | | | | |
| N-091 | One "My tools" hub listing every tool with search and pinned favourites | 1 | M | y-device | Search filters by translated name; pins first |
| N-092 | Back up my device-only tool data to a file and restore it | 1 | M | n | Round trip restores identical data; bad file refused; other app keys untouched |
| N-093 | Erase my tool data, per tool or all | 1 | S | n | Only my namespace is removed |
| N-094 | A monthly personal report: attendance, spend, focus minutes, on this device only | 2 | M | n | Numbers match the tools |
| N-095 | A printable exam-and-deadline sheet | 2 | S | n | Print view lists by date |
| N-096 | A semester reset that archives old subjects | 2 | S | y-device | Archive readable; new semester starts empty |
| N-097 | Due-today reminders shown when I open the app | 1 | S | n | Card lists assignments, fees, books due; hidden when none |
| N-098 | A share-a-template feature for bus timings and holiday lists as copyable codes | 2 | S | n | Imports merge without duplicates |
| N-099 | A glossary of college terms for newcomers | 3 | S | n | Searchable |
| N-100 | A lost-ID and lost-item action checklist that links to the lost board | 3 | S | n | Link opens Boards |
| N-101 | A printable emergency card (blood group, contact) I choose to fill | 3 | S | y-device | Stored only on this device |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-27 | engineering | Created |
