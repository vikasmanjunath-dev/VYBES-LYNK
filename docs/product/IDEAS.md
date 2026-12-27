# Improvement ideas for existing screens (build-ready)

Version: 1.0   Date: 2026-12-27   Status: BACKLOG\
Owner: product owner   Reader: builders   Answers: which screen improvements to build next\
Classification: internal\
Source of truth: the code; a row is done when it carries DONE\
Current as of: working tree, 2026-12-27\
Scope: small improvements to screens that already exist. New capabilities are listed in FEATURES_101.md (timetable clash warnings and focus-minute totals are there, so they are not repeated here).

Rules for every row: new strings in EN, HI and KN; demo and Supabase backends behave the same; test first; 44 px touch targets; no new paid or third-party service. Paths are under `src/`. "lib" means a small pure function with its own test. Ordered by value for effort. Mark a row done by adding `DONE` after its ID.

| ID | What the student sees | Files to touch | Acceptance | Size | SQL |
|---|---|---|---|---|---|
| I-01 | Web links in personal and group chat messages can be tapped | new lib/linkify.tsx, components/Highlight.tsx or MessageBubble.tsx | Only http/https become links, open in a new tab with `noopener noreferrer`, full address stays visible, search highlight still works | S | n |
| I-02 | Links in event details, board posts and club announcements can be tapped | pages/EventPage.tsx, components/BoardCard.tsx, ClubAnnouncements.tsx (reuse I-01) | Same rules as I-01 on all three | S | n |
| I-03 | Search also finds board posts (lost and found, notes, rides) | pages/SearchPage.tsx | "Boards" group with up to the same count as other groups; each row opens /boards with that post findable; one failing source does not hide others | S | n |
| I-04 | Inbox requests show the sender's branch and year, and the name opens their profile | pages/InboxPage.tsx | Meta line under name; tap name goes to /u/:id; Accept and Decline unchanged | S | n |
| I-05 | A person's page says what you have in common (shared interests and vibes) | pages/PersonPage.tsx, lib | "You both: ..." line, case-insensitive; hidden when nothing is shared | S | n |
| I-06 | Safety menu on a person links to the safety page and emergency numbers | components/SafetyActions.tsx | "Safety help" item opens /safety; existing report and block flows unchanged | S | n |
| I-07 | "Vibes (any of)" on Find and the onboarding consent line follow the chosen language | pages/FindPage.tsx, OnboardingPage.tsx, lib/i18n*.ts | No hardcoded English on those two lines in HI and KN | S | n |
| I-08 | Tap an interest on someone's profile to find others who share it | pages/PersonPage.tsx, FindPage.tsx, components/PersonCard.tsx (TagRow) | Opens /find with that interest set as the only filter; Back returns to the profile | S | n |
| I-09 | Team-ups can be filtered to "Has a place" | pages/TeamupsPage.tsx | Chip hides full posts; partial-results note as on Circles; Clear filters resets it | S | n |
| I-10 | Team-ups can be sorted "Ending soon" | pages/TeamupsPage.tsx, lib/teamups.ts | Chip orders loaded posts by end time, posts without one last | S | n |
| I-11 | Host can "Post again" an ended or cancelled event with fields filled in | pages/EventPage.tsx, components/EventEditor.tsx | Editor opens with title, venue, details, capacity; date and time empty; creates a new event | S | n |
| I-12 | Author can "Post again" a closed or expired team-up | pages/TeamupPage.tsx, components/TeamupEditor.tsx | New post prefilled; old one unchanged | S | n |
| I-13 | Author can "Post again" an expired board post | components/BoardCard.tsx, BoardEditor.tsx, pages/BoardsPage.tsx | Editor prefilled from old post without photo or past time | S | n |
| I-14 | Tap a lost-and-found photo to see it large | components/BoardCard.tsx | Dialog with the full photo and alt text, closes with Escape, focus returns | S | n |
| I-15 | Share link on each board post | components/BoardCard.tsx, ShareLink.tsx, pages/BoardsPage.tsx (read `?q=`) | Shared link opens Boards showing that post by title search | S | n |
| I-16 | Show a QR code for an event, circle or team-up so people nearby can scan it | components/ShareLink.tsx (lazy QrCode) | "Show QR" opens a dialog with the same address as the link; no QR code library loaded until opened | S | n |
| I-17 | Find has "Hide people I'm connected with" | pages/FindPage.tsx | Chip removes connected people from loaded results; count updates | S | n |
| I-18 | Find can sort by "Most in common" | pages/FindPage.tsx, lib/match.ts | Sorts loaded results by shared interests and vibes; off by default | S | n |
| I-19 | Map can show only my connections | pages/MapPage.tsx | Chip filters pins, list and count; included in Clear; my own pin stays | S | n |
| I-20 | Map people list shows connections first, marked "Connected" | pages/MapPage.tsx | Order and label only; no new data about anyone | S | n |
| I-21 | Name search inside the map people list | pages/MapPage.tsx | Box appears from 9 people; filters the list only | S | n |
| I-22 | Events have a "Today" chip beside "This week" | pages/EventsPage.tsx, lib/events.ts | Shows events that start today or are live now; Clear resets | S | n |
| I-23 | Club page shows "starts in ..." for the next meet | pages/CirclePage.tsx (CountdownChip) | Chip shown only for a future meet, matching the circle card | S | n |
| I-24 | Event cards say Going, Interested, Waitlisted or Hosting | components/EventCard.tsx | Word chip from `my_rsvp`/`is_mine`; nothing otherwise | S | n |
| I-25 | Team-up cards say Yours, Applied, In the team or Declined | components/TeamupCard.tsx | Word chip from `my_response`/`is_mine`, same words as the post page | S | n |
| I-26 | Study screen shows "Now in class" or "Next class at ..." | pages/StudyPage.tsx, lib/timetable.ts | From my saved slots; nothing shown when no more classes today | S | n |
| I-27 | Copy one day's classes to another day in the timetable | components/TimetablePanel.tsx, lib/timetable.ts | Skips overlaps, respects the slot limit, saved only on Save | S | n |
| I-28 | Study rooms can be searched by name or subject | components/StudyRooms.tsx | Box appears from 6 rooms; "no match" message | S | n |
| I-29 | Escape clears the Find search box, as on Events and Circles | pages/FindPage.tsx | Escape empties a non-empty query and keeps filters | S | n |
| I-30 | From a connection's profile, one tap to find a common free slot | pages/PersonPage.tsx, components/TimetablePanel.tsx | Only for connections; same "not sharing" message as today | S | n |
| I-31 | Star a connection to keep them at the top of My connections | pages/DashboardPage.tsx, lib/connectionList.ts | Device-local, per account; unread chats still come first | S | n |
| I-32 | "Mark all read" in the Inbox | pages/InboxPage.tsx | Marks personal and group unread; requests stay; errors shown with retry | S | n |
| I-33 | Search remembers my recent searches | pages/SearchPage.tsx, lib/recent.ts | Same behaviour and Clear as Find | S | n |
| I-34 | Profile page has jump chips (Privacy, Verification, Notifications, Account ...) | pages/ProfilePage.tsx | Horizontal row scrolls to the section and moves focus to its heading | S | n |
| I-35 | "Preview how others see me" on Profile | pages/ProfilePage.tsx, components/PersonCard.tsx | Shows saved name, photo, branch, bio, tags without action buttons; never shows private fields | S | n |
| I-36 | "Send a test alert" under notification settings | pages/ProfilePage.tsx, lib/browserNotify.ts | Asks permission if needed; explains when blocked or quiet hours are on | S | n |
| I-37 | Feed has a "My posts" filter | pages/FeedPage.tsx | Shows loaded posts where `is_mine`, including pending ones; empty state | S | n |
| I-38 | Boards can be sorted "Ending soon" | pages/BoardsPage.tsx, lib/boards.ts | Chip orders loaded posts by expiry | S | n |
| I-39 | Boards can be filtered to "Has a photo" for lost and found | pages/BoardsPage.tsx | Chip visible on lost/found kinds only | S | n |
| I-40 | Events show "Posted by verified" mark next to the host | pages/EventPage.tsx, components/VerifyMark.tsx | Same mark as profiles; nothing for unverified hosts | S | n |
| I-41 | Team-up applicants and team members show the verified mark | pages/TeamupPage.tsx, components/VerifyMark.tsx | Mark beside names in answers and team list | S | n |
| I-42 | Club member list shows verified marks | pages/CirclePage.tsx, components/VerifyMark.tsx | Mark beside names; order (owner, mods, members) and name filter unchanged | S | n |
| I-43 | Moderators can search the report queue by name or words | pages/AdminPage.tsx, lib/i18nMod.ts | Filters loaded reports in people and content queues; count updates | S | n |
| I-44 | Moderators can filter people reports by category | pages/AdminPage.tsx | Chips from categories present; works with status filter | S | n |
| I-45 | Moderator action dialog offers standard warning and note texts | pages/AdminPage.tsx, lib/i18nMod.ts | Picking one fills the editable field; nothing sent automatically | S | n |
| I-46 | Admin queue tabs show open counts | pages/AdminPage.tsx, components/ModeratorCard.tsx (reuse counts) | Number on each tab the moderator may see; hidden at zero | M | n |
| I-47 | Unread chats in the Inbox show the person's photo | pages/InboxPage.tsx | Avatar replaces the message icon; same link and count | S | n |
| I-48 | Join page has a Share button on the phone app | pages/JoinPage.tsx, lib/nativeShare.ts | Opens the share sheet when available, otherwise copies; skip if the share-sheet work already covers this page | S | n |
| I-49 | Activity filter remembers my last choice | pages/ActivityPage.tsx, hooks/useSessionState.ts | Choice kept for the session | S | n |
| I-50 | Calendar lets me download a single event from its row | pages/CalendarPage.tsx, lib/ics.ts | Button per non-waitlisted row downloads one .ics | S | n |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-27 | product scout | First 50 items |
