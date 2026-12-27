# Changelog
Nothing below "Unreleased" says it is live: the database stops at 20261123.

## Unreleased (2026-12-25)
### Improved (screen backlog I-01 to I-50)
- Tappable web links; board posts in search, share links, "Post again", QR codes; new filters and sorts on Find, Map, Events, Team-ups, Boards, Feed; timetable and study helpers; profile preview, jump chips and test alert; moderator search, standard texts and queue counts.
### Added (student tools, batch 1)
- Timer, report, minutes, event planner and poster, interview practice, aptitude drill, portfolio, rooms and holidays, lent and borrowed, converter, semester goals.
- To-do, focus timer, study gap plan, backlogs, library, notes, emergency card, habits, mood and breathing, random picker, word counter, QR maker.
- Bus times, helplines, placements, resume, fees, eligibility check, activity points, get home safe, newcomer steps, backup and erase.
- Revision plan, flashcards, due work, today view with calendar file and free times, event clash warning, budget, leave planner, bill split.
- Student tools at /tools, kept only on this device: attendance, marks needed, SGPA and CGPA, exams, syllabus.
### Fixed (2026-12-27, debug run)
- A report already decided by another moderator can no longer be decided again (needs migration 20261229000300).
- Circles can be edited after their meet-up has passed (needs migration 20261229000200).
- Hosts can edit a running event's venue and details (needs migration 20261229000100).
- Moderators see the newest appeal and verification decisions first (needs migration 20261229000000).
- Demo mode: people search has the same hourly limits as the server.
- Demo mode: group messages can be deleted only by the sender or a group manager, as on the server.
- If saving a new profile photo fails, the old one stays.
- A failed load of the confession queue, your appeal, the door code or shared contacts now says so, with Try again.
- Demo mode: muting someone affects only your own account.
- Demo mode: deleting an account now removes the same data the server would.
### Fixed (2026-12-27, language and robustness)
- The footer and demo note on the sign-in screens follow Hindi or Kannada.
- A damaged saved "Not now" list or demo feed is ignored.
- Going Back no longer leaves scroll listeners behind.
- Demo mode releases a board photo when it is replaced or removed.
### Fixed (2026-12-26, language, names, alerts, sign-in link)
- Every error message, profile badge, filter chip, text-size and feedback option, profile fact, story colour, reaction name and theme button follows Hindi or Kannada (not yet checked by a native speaker).
- Background alerts now appear on Android browsers, and tapping one brings the app forward.
- Android app: a sign-in link is accepted only after this app opened Google sign-in, so a web page cannot sign someone into another account.
- Initials no longer cut an emoji or a Kannada or Hindi letter in half; very long names fit on the share card.
- A cut-off or mistyped link says "not found" instead of "something went wrong".
- A long pasted link wraps instead of widening cards and pages on a phone.
- Android back closes the open dialog, menu or map card before leaving the screen; two stacked dialogs close one at a time.
- The Android clock and battery icons follow the theme chosen in the app.
- Tapping the current tab scrolls to the top. The installed app icon shows the waiting count.
- Long-press the installed app icon for Find, Map and Events. Shared links show a title, text and picture.
- A link opened while signed out survives moving between the log-in and sign-up screens.
- A language, theme or text-size change in one tab applies in the others.
- The timetable shows days and times in Hindi and Kannada.
- The syllabus tool's checkboxes have a full-size tap target.
- The keyboard stays open after Send in chats, and in the Android app the box being typed in is no longer left half under it.
- Error messages interrupt screen readers, and the Hindi Connect button can be named by voice control.
- Leaving the map while it was zooming threw an error.
- Android app: in dark theme the status bar was a light strip with invisible icons.
- A failed background refresh or chat poll no longer replaces what is on screen with an error; a late answer no longer overwrites a newer one.
- Fixes to the live timer, confession reveal, event waitlist order, study room switching, the search limit and deleted group messages (migration 20261228); demo mode matches.
- Android app: links open the phone's share sheet; "Add to calendar", the profile card and the data download go through it too.
- Android app: opening Terms from the sign-up form no longer wipes it; a refused Google sign-in says why and the button no longer spins; no stale cached screens after an update; the Print button (which did nothing) is hidden; vibration permission added.
- "Show more" on people, circles, events, team-ups and boards goes past the server's 50 or 60 row limit.
- Android app: invite links, shared links, the check-in QR and the profile card QR now use the public website address. Before, they pointed at the app's own local address and did not work for anyone else.
- Android app: "Add to calendar" and saving the profile card now say to use the website, instead of doing nothing (or claiming the picture was saved).
- Study rooms have an opt-in "Keep screen on" switch for focus time (where the device supports it).
- Your timetable can be added to the phone calendar as weekly repeating classes.
- A search that fails (offline or server error) says so with a retry, instead of "nothing found".
- Signing in as someone else from a second tab rebuilds the open screens, so nothing of the previous account stays visible.
- Moderator day figures follow campus time (IST); before, anything between midnight and 5:30 am counted on the previous day (migration 20261227, not yet applied to live).
- On a phone turned sideways, all map buttons stay on screen.
- High-contrast (forced colours) mode: switches, the selected tab and filter, card edges, buttons, map legend and current tab are visible.
- The main action on an event, circle and team-up page (Going, Join, I'm in) is a solid button.
- The invite message and the profile card caption are written in the chosen language.
- A new student's inbox shows what will turn up there and a Find people button under the verify card.
- On a narrow phone with large text, dialog buttons wrap instead of running to the edge.
- Hindi and Kannada: the Find filter button and result count, photo descriptions, the profile card year, study room minutes and saved-search names.
- A saved search with only a minimum age is named "18+ yrs", not "18- yrs".
### Added
- The dashboard moderator card follows the chosen language (Hindi/Kannada words load only when needed).
- Moderator screens in Hindi and Kannada (not yet checked by a native speaker). ID-photo consent lines stay English (D-105).
- "Free right now" on the dashboard, from shared timetables.
- Push to moderators on a new person report (20261221).
- Weekly pilot results snapshot; pre-deploy schema warning; generated references for requirements, screens, parameters and access rules.
### Changed
- The anonymous feed is off unless the owner turns it on (20261220).
### Fixed
- Slow connections no longer erase what was typed while a message or form was sending, or leave a sent message as a draft.
- A second tap on Accept or Decline in the inbox does nothing; signing out during Go Live stops location.
- "Today" means the local calendar day (team-ups, board posts, meet-up limit, daily question).
- Map and confessions stay inside the viewer's campus (20261226).
- Real builds no longer contain the demo backend or the demo password.
- Android app data is left out of device backups; account deletion also clears the quiz-skip mark.
- "Verified only" shows verified people as soon as their level loads.
- Editor, composer and room dialogs lock their fields while sending; a phone or age typed during its save is kept.
- Map pin names and location messages follow the chosen language.
- Demo mode: the switched-off feed stays off and lists nothing.
- Report and editor dialogs stay open while sending, so a failed send no longer loses the typed text.
- Long Kannada daily-question answers wrap instead of widening the dashboard.
- The browser-test failure switch is refused by every build except the test build (`dist-e2e`).
- A failed load no longer reads as an answer: the Inbox does not say all clear, the group chat bell waits for the real setting, and the share card says when the verified mark or vibe may be missing.
- Suspended, banned and not-yet-onboarded accounts could read chats, profiles and chat photos (20261219).
- The apply script could replay old files over an existing database.
- Study year 6 is refused by the form and the database (20261222).
- Demo mode: the group notification switch is saved; moderators limited to a campus see only that campus, including announcement removal and event statistics.
- Demo mode: a suspended account sees no connections or unread counts and cannot read report outcomes or report people, as with the database.
- Moderators can open a chat photo only while a report from that chat is open (20261223).
- The Privacy Policy now lists every feature that stores data, and Firebase for Android push.
- "Download my data" includes hearts, feed reports, study rooms and circle removals (20261224).
- A profile photo that cannot be re-encoded is refused instead of uploaded with its location data.
- The live audit fails when a clean-up job is missing; `schedule_jobs.sql` adds them.
- Review fixes (20261225): suspended accounts read less; a reported photo is kept and shown to the moderator; report alerts cannot stall.
- A chat photo and its message actions are separate controls for keyboard and screen reader users.
- Moderators are warned when reported photos cannot be checked, can retry and enlarge them, and see later photos.
- "Remove photo" is now "Remove profile photo".
- Red buttons and labels meet the contrast minimum.
- Blue, green, pink, orange and grey text meet the contrast minimum on tinted and filled controls in both themes.
- Moderator screens no longer scroll sideways on a narrow phone, and "Back" is a 44 px target.
- After closing a report or menu dialog the keyboard focus returns to the message or menu button, and stays inside an open dialog.
- "Download my data" includes the notes added with later reported photos.
- A group chat report that fails to send no longer closes the dialog.
- After the 90-day hold the moderator is told why a reported photo is gone.
- Moderator dialogs no longer lose the typed note when an action fails, or carry it to another report.
- The apply script stops when the live audit fails.
- Announcements, official clubs and club events that fail to load show an error with retry instead of looking empty.
- The weekly digest says when part of it could not be loaded.
- A phone number or age that fails to save stays in the box.
- Signing out now removes this phone's push token.
- Suspended and banned accounts can download or delete their data.

## Build batches (newest first, from `updates-ledger.txt`)
| Update | Summary |
|---|---|
| 188 | 2026-12-25): Free right now card (client only), founder brainstorm |
| 187 | 2026-12-25): report alert to moderators, audit checks, task backlog |
| 186 | 2026-12-25): suspended accounts and table reads, apply-script replay guard, weekly KR snapshot |
| 185 | 2026-12-25): restricted-account guards, anonymous feed switch (off), year limit, plan re-baseline (2 migrations |
| 184 | ops scripts and Edge Function hardening |
| 180 | e2e race sweep |
| 179 | src/components/ui/Modal.tsx |
| 178 | src/context/ToastContext.tsx |
| 177 | src/components/ui/Modal.tsx |
| 177 | e2e/helpers.ts |
| 176 | src/lib/newConnection.ts |
| 176 | src/lib/toastTime.ts |
| 175 | src/lib/newConnection.ts |
| 175 | src/components/ui/Modal.tsx |
| 174 | src/lib/newConnection.ts |
| 174 | src/components/ui/Modal.tsx |
| 173 | src/components/RequestAge.tsx |
| 171 | src/lib/ics.ts |
| 172 | src/components/SayHi.tsx |
| 171 | src/pages/DashboardPage.tsx |
| 170 | src/lib/ics.ts |
| 172 | src/components/SayHi.tsx |
| 171 | src/lib/circleGoal.ts |
| 170 | src/lib/circleGoal.ts |
| 169 | src/lib/requestAge.ts |
| 169 | src/lib/ics.ts |
| 168 | scripts/ops/preflight.sh |
| 167 | src/lib/sayHi.ts |
| 168 | src/pages/CalendarPage.tsx |
| 166 | LOG.md |
| 167 | src/App.tsx |
| 166 | src/App.tsx |
| 165 | scripts/backup/pgclient.sh |
| 165 | src/App.tsx |
| 164 | docs/ops/DEPLOY.md |
| 163 | src/components/ForYou.tsx |
| 162 | src/components/ModeratorCard.tsx |
| 161 | src/lib/chatSearch.ts |
| 160 | src/lib/chatSearch.ts |
| 159 | src/lib/reportWait.ts |
| 158 | src/components/InsightsPanel.tsx |
| 157 | src/lib/reportWait.ts |
| 156 | e2e/draftmark.spec.ts |
| 155 | src/components/CircleCard.tsx |
| 154 | src/pages/DashboardPage.tsx |
| 155 | src/components/GroupsSwitch.tsx |
| 154 | src/components/ui/Chip.tsx |
| 153 | project notes |
| 152 | project notes |
| 151 | project notes |
| 150 | e2e/filterchips.spec.ts |
| 149 | src/pages/EventsPage.tsx |
| 148 | src/pages/BoardsPage.tsx |
| 147 | src/pages/EventsPage.tsx |
| 146 | project notes |
| 145 | src/pages/CirclesPage.tsx |
| 144 | e2e/chatsearch.spec.ts |
| 143 | src/pages/ChatPage.tsx |
| 142 | e2e/filterchips.spec.ts |
| 141 | e2e/filterchips.spec.ts |
| 140 | src/pages/EventsPage.tsx |
| 139 | src/lib/venueUrl.ts |
| 138 | src/pages/CirclesPage.tsx |
| 137 | src/lib/eventWeek.ts |
| 136 | src/components/Highlight.tsx |
| 135 | src/lib/startsIn.ts |
| 134 | src/components/GroupChat.tsx |
| 133 | src/lib/chatSearch.ts |
| 132 | scripts/ops/healthcheck.mjs |
| 131 | scripts/verify-headers.mjs |
| 130 | supabase/tests/shim.sql |
| 129 | scripts/config-sql.mjs |
| 128 | scripts/ops/connect.sh |
| 127 | scripts/backup/drill-local.sh |
| 126 | .vercelignore |
| 125 | supabase/functions/push/index.ts |
| 124 | docs/design/CAMPUS_TWO.md |
| 123 | scripts/ops/storage-audit.sql |
| 122 | scripts/roster-sql.mjs |
| 121 | src/lib/ics.ts |
| 120 | e2e/overflow-lang.spec.ts |
| 119 | src/components/SuggestionCard.tsx |
| 118 | src/components/ChatPhoto.tsx |
| 117 | src/pages/MapPage.tsx |
| 116 | src/components/VibeArchetype.tsx |
| 115 | src/components/VibeQuiz.tsx |
| 114 | src/components/TrustSections.tsx |
| 113 | src/pages/ChatPage.tsx |
| 112 | src/lib/i18nPlaceholders.test.ts |
| 111 | src/components/MentorMatches.tsx |
| 110 | src/components/BoardEditor.tsx |
| 109 | src/components/ShareCard.tsx |
| 108 | src/lib/match.ts |
| 107 | src/components/ForYou.tsx |
| 106 | src/components/RelationActions.tsx |
| 105 | src/components/MeetupShare.tsx |
| 104 | src/components/InviteButton.tsx |
| 103 | src/components/layout/AppShell.tsx |
| 102 | src/pages/DashboardPage.tsx |
| 101 | src/lib/dailyPrompt.ts |
| 100 | src/lib/digest.ts |
| 99 | src/index.css |
| 98 | e2e/a11y-detail.spec.ts |
| 97 | src/components/GroupChat.tsx |
| 96 | src/hooks/useSingleFlight.ts |
| 95 | src/lib/sessionState.ts |
| 94 | src/lib/badgeText.ts |
| 93 | src/pages/ProfilePage.tsx |
| 92 | src/lib/staleChunk.ts |
| 91 | src/pages/ProfilePage.tsx |
| 90 | scripts/ops/i18n-review.mjs |
| 89 | src/components/VerificationSection.tsx |
| 88 | src/pages/ProfilePage.tsx |
| 87 | src/pages/MapPage.tsx |
| 86 | src/pages/JoinPage.tsx |
| 85 | src/pages/SafetyPage.tsx |
| 84 | src/pages/SignupPage.tsx |
| 83 | src/pages/LoginPage.tsx |
| 82 | src/lib/errors.ts |
| 81 | src/lib/validationText.ts |
| 80 | src/components/GroupChat.tsx |
| 79 | src/components/EventCheckIn.tsx |
| 78 | src/components/EventEditor.tsx |
| 77 | src/components/TeamupEditor.tsx |
| 76 | src/pages/CirclePage.tsx |
| 75 | src/pages/EventPage.tsx |
| 74 | src/lib/push.ts |
| 73 | src/hooks/useSignOut.ts |
| 72 | src/lib/events.ts |
| 71 | src/lib/badgeText.ts |
| 70 | src/components/EventCard.tsx |
| 69 | src/pages/StudyPage.tsx |
| 68 | src/components/FeedCards.tsx |
| 67 | .gitignore |
| 66 | RUNBOOK.md |
| 65 | scripts/ops/kr-queries.sql |
| 64 | goals.md |
| 63 | src/components/BoardCard.tsx |
| 62 | src/pages/BoardsPage.tsx |
| 61 | 2026-11-28): Circles and Team-ups lists translated |
| 60 | 2026-11-28): large-text audit test |
| 59 | 2026-11-28): all-screens audit and fixes |
| 58 | 2026-11-28): Events list translated |
| 57 | 2026-11-28): Back-scroll race fix; meet-up check steadied |
| 56 | 2026-11-27): connections unread-first and search |
| 54-55 | 2026-11-27): earlier messages in chats; composer drafts |
| 53 | 2026-11-27): expires-today highlight |
| 52 | 2026-11-27): clear filters button |
| 51 | 2026-11-27): scroll position restored on Back |
| 50 | 2026-11-27): merged-zip script |
| 49 | 2026-11-27): Hindi/Kannada loaded on demand |
| 48 | 2026-11-27): calendar link on Happening soon |
| 47 | 2026-11-27): device-data section translated |
| 46 | 2026-11-27): Search page translated |
| 45 | 2026-11-27): search Enter opens first result |
| 44 | 2026-11-27): event countdown translated; member search e2e |
| 43 | 2026-11-27): circle member search |
| 42 | 2026-11-27): PRD_15, offline-aware chat send, docs refresh |
| 41 | 2026-11-27): study timer phase alert |
| 40 | 2026-11-27): chat screens translated |
| 39 | 2026-11-27): block and report dialogs translated |
| 38 | 2026-11-27): calendar headings, clash flag, translation |
| 37 | 2026-11-27): Inbox translated (HI/KN need native review |
| 36 | 2026-11-27): plan.md, tracker.md, all docs refreshed, docs freshness check |
| 35 | 2026-11-27): full e2e run fixes (title button label; timing in two specs; port in csp spec |
| 34 | 2026-11-27): story, poll and feedback drafts kept per tab (never confessions |
| 33 | 2026-11-27): slash search shortcut; tap compact title to go to top (client-only |
| 32 | 2026-11-27): list filters remembered per tab; unread count in the browser tab title (client-only |
| 31 | 2026-11-27): share link on event, circle and team-up pages (client-only |
| 30 | 2026-11-27): chat day headings and copy message (client-only |
| 29 | 2026-11-27): chat characters-left counter (client-only |
| 28 | 2026-11-27): Activity filter (client-only |
| 27 | 2026-11-27): new-message count on Jump to latest (client-only |
| 26 | 2026-11-27): group chat unread line and jump to latest (client-only |
| 25 | 2026-11-27): admin scope D and E (migration NOT applied |
| 24 | 2026-11-27): admin scope C, content queues (migration NOT applied |
| 23 | 2026-11-27): per-campus admin scope A+B (migrations NOT applied |
| 22 | 2026-11-27): admin scope plan (docs only |
| 21 | 2026-11-27): contrast fix on secondary-button hover; axe sweep covers 8 more pages (no migration |
| 20 | 2026-11-27): chat unread line and jump to latest (client-only, no migration |
| 19 | 2026-11-27): club notices and event reminders in Activity (client-only, no migration |
