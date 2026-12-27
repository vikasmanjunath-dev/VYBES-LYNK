# Audit and polish backlog (started 2026-12-25)

Status: `[ ]` to do, `[x]` done and checked, `[-]` checked, no change needed (reason given).
Owner-only work stays in `tracker.md`.

## A. Language: text and dates that ignore the chosen language
Taken over by the other session working in this folder (2026-12-25); not mine to edit. A14 checked: the meet-up note is English as a whole, so no change.
- [x] A01 SocialContext: "sent you a request" toast is English only
- [x] A02 SocialContext: "accepted your request" toast is English only
- [x] A03 SocialContext: "sent you a message" toast is English only
- [x] A04 AppShell restricted screen: "Until <date>" is English and device locale
- [x] A05 CirclesPage: "Circle created" toast
- [x] A06 EventsPage: "Event posted" toast
- [x] A07 TeamupsPage: "Posted" toast
- [x] A08 VerificationSection: "Sent to the moderators" toast
- [x] A09 GroupChat message times use the device locale
- [x] A10 ClubAnnouncements day labels use the device locale
- [x] A11 TrustSections report dates use the device locale
- [x] A12 boards.ts date labels use the device locale
- [x] A13 calendar.ts day headings are fixed to en-IN
- [-] A14 meetup.ts note times are fixed to en-IN (note is English)
- [x] A15 AuthContext profile error is English only
- [x] A16 HI sweep: every route, list English text that is not user content (swept default views; footer and demo note fixed. Left in English: tagline, brand, consent/Terms, degree and branch names, vibe names, interests, map credit, "Chat" title while a chat loads; dialogs and menus not swept)
- [x] A17 KN sweep: every route, same check (same result as A16)

## B. Layout and accessibility by route
- [ ] B01 No sideways scroll at 320 px in Hindi, all main routes
- [ ] B02 No sideways scroll at 320 px in Kannada, all main routes
- [ ] B03 No sideways scroll at 320 px with largest text in Kannada
- [ ] B04 Tap targets at least 44 px in HI/KN
- [ ] B05 Axe serious/critical zero in HI
- [ ] B06 Axe serious/critical zero in KN dark
- [ ] B07 `<html lang>` follows the chosen language
- [ ] B08 Page titles follow the chosen language
- [ ] B09 Toast region announces politely; errors assertively
- [ ] B10 List keys by index (PersonCard, FeedComposer, FeedCards, Feedback, TimetablePanel, PersonSheet): any reorderable list?

## C. Input limits and robustness
- [x] C01 ChatPage search box has no length limit
- [x] C02 GroupChat search box
- [x] C03 DashboardPage connection search
- [x] C04 FindPage search
- [x] C05 SearchPage search
- [x] C06 CirclesPage search
- [x] C07 CirclePage member search
- [x] C08 TeamupsPage search
- [x] C09 EventsPage search
- [x] C10 BoardsPage search
- [x] C11 Every JSON.parse of stored data tolerates wrong shapes (match, trust, sessionState, recent, activity, demoFeed)
- [x] C12 Storage access in components is wrapped against blocked storage
- [x] C13 Every `addEventListener` and `setInterval` is cleaned up
- [x] C14 Every `createObjectURL` is revoked
- [x] C15 Swallowed errors: none hides a user action that failed
- [x] C16 Unknown route shows the not-found screen
- [x] C17 Bad `:id` on circle, event, team-up, person and chat shows a calm empty state
- [x] C18 Double tap on create buttons cannot create twice
- [x] C19 Offline: each create form keeps its text when the send fails
- [x] C20 Signed-out deep link returns to the page after login

## D. Security and privacy
- [x] D01 External links carry `rel="noopener noreferrer"`
- [x] D02 No raw HTML injection sinks in `src`
- [x] D03 No console logging of user data
- [x] D04 Every device-local key is kept or cleared on purpose (`deviceData.ts`)
- [x] D05 Sign-out clears drafts and recent searches
- [x] D06 Every RPC the client calls exists in migrations
- [x] D07 Every public SQL function revokes from anon (lint:sql)
- [x] D08 CSP in `vercel.json` covers every outside host the app uses
- [x] D09 No secrets in tracked files
- [x] D10 `npm audit` on production dependencies

## E. Performance and upkeep
- [x] E01 Initial JS within 250 KB
- [x] E02 Largest lazy chunks: anything loaded that the page does not need
- [x] E03 Unused i18n keys
- [x] E04 Unused exports in `src/lib`
- [x] E05 `docs:audit` clean
- [x] E06 Migration lint clean
- [x] E07 SQL suite with round trip
- [x] E08 Full unit suite
- [x] E09 Full browser suite
- [x] E10 Ledger, LOG and tracker match the work

---

# Run 2026-12-26 (second): task list
Same status marks. No git, nothing applied to live.

## F. Language
- [x] F01 Every error code has a Hindi and Kannada message (39 missing)
- [x] F02 Sign-up rejection message follows the chosen language
- [x] F03 A test fails when a new error code lacks a translation
- [x] F04 Scan `src` for remaining hardcoded English outside consent, legal and dev screens
- [x] F05 Plurals and number formats in Hindi and Kannada strings with counts
- [x] F06 Browser notification and push titles: which language, and is it intended

## G. Client and database agree
- [x] G01 RPC names and parameter names match SQL (162 checked, no mismatch)
- [x] G02 Columns selected from tables exist and are granted
- [x] G03 Client input limits equal SQL limits (each form)
- [x] G04 Demo backend raises the same error codes as SQL (per function)
- [x] G05 Realtime subscriptions use tables that are published for realtime
- [x] G06 Storage paths and size/type limits match the bucket policies
- [-] G07 `official_clubs` lists a creator-less club on every campus (known, latent)

## H. Web app shell
- [x] H01 Service worker is registered on web: update behaviour after a deploy, and docs that say otherwise
- [x] H02 Precache holds only what is needed (size of first install)
- [x] H03 CSP allows everything the built app loads (worker, manifest, QR, share card)
- [x] H04 Cache headers: `sw.js` and `index.html` are not held stale
- [-] H05 `/design` page in real builds (known; owner decision, leave)

## I. Correctness sweeps
- [x] I01 Calendar file: time zones, escaping, long lines
- [-] I02 Study timer after the tab sleeps
- [-] I03 Map: live expiry and stale pins
- [x] I04 Image resize: huge, rotated, non-image input
- [x] I05 Share card with very long names
- [-] I06 Search and filters with accents, Kannada and Devanagari normalisation
- [x] I07 Names and initials with emoji or combining marks
- [x] I08 Scripts in `scripts/ops` fail loudly on missing input

## J. Upkeep
- [x] J01 verify, size, docs:audit
- [x] J02 SQL suite with round trip
- [x] J03 Full browser suite
- [x] J04 Review sheet, tracker, ledger, CHANGELOG

## Run 2026-12-26 (third)
- [x] K01 Broken or truncated id in a link reads as not found
- [x] K02 Long unbroken text does not widen any screen (browser test)
- [x] K03 Campus boundary on every join, vote, heart, check-in and request function (no gap found)
- [x] K04 Forms cannot be submitted twice (no gap found)
- [x] K05 Clipboard, share and location failures are handled (no gap found)
- [x] K06 verify, size, docs:audit, full browser suite (176; one test-only flake fixed)

## Run 2026-12-26 (fourth): polish to app quality
### M. Feels like an app
- [x] M01 Android back closes the open dialog or menu before leaving the screen
- [x] M02 Escape closes only the top dialog when two are stacked
- [x] M03 Android status bar follows the theme chosen in the app
- [x] M04 Tapping the current tab scrolls that screen to the top
- [x] M05 Installed app icon shows the waiting count
- [x] M06 Install manifest: stable id, shortcuts to Find, Map, Events
- [-] M07 Load screens ahead (skipped: the service worker and the app package already hold every file)
### N. Sharing
- [x] N01 Shared links show a title, text and picture in chat apps
- [x] N02 A shared event, team-up or circle says what it is, not just an address
- [x] N03 A link opened while signed out returns there after sign-up too
### O. Chat
- [x] O01 A message that fails to send is kept and can be retried
- [-] O02 Tappable links (owner decision: makes phishing easier)
- [x] O03 Time and day separators are correct across midnight
### P. Robustness
- [x] P01 Full keyboard pass on every screen (focus visible, order, no traps)
- [x] P02 200% text size and 320 px width on every screen
- [x] P03 Slow network: every screen shows loading, not empty
- [x] P04 Second tab: sign-out and language stay in step
### Q. Publish
- [x] Q01 verify, SQL suite, full browser suite
- [x] Q02 Records, commit, push, CI green
### R. Dependencies
- [x] R01 Safe updates from the open Dependabot pull requests (jsdom held at 31.0: the newer one breaks the test runner)
- [x] R02 CI actions off the deprecated Node 20
- [-] R03 framer-motion 15 and jest-dom 8 (major versions: separate change)
### S. Found by sweeping the running app
- [x] S01 Every button on every screen, as student and moderator: no errors
- [x] S02 Timetable days and times follow the language
- [x] S03 English left on screen in Kannada (filters, result count, photo descriptions, card year, minutes)

## Run 2026-12-26 (fifth)
### T. Dialogs, empty states and tough conditions
- [x] T01 Every dialog and menu in Kannada: no English left
- [x] T02 Every dialog at 320 px with the largest text: fits, scrolls, buttons reachable
- [x] T03 A brand-new student (nothing connected, nothing joined): every screen guides them
- [-] T04 Offline: every screen says so and nothing loses typed text
- [x] T05 Full storage or blocked storage (private mode): the app still works
- [-] T06 Very large lists: Find, inbox, chat history stay responsive
- [x] T07 Invite and profile card captions follow the language (the meet-up safety note stays English: its translation needs review first)
(T04, T06: already covered by the offline banner, kept drafts, paging and the perf spec.)
### U. Visual pass
- [x] U01 Desktop and dark mode screens reviewed; event, circle and team-up pages now have one clear main action
- [x] U02 High-contrast (forced colours) mode
- [x] U03 Dashboard search link centred when it wraps
- [x] U04 Phone turned sideways: map controls on screen

## Long run 2026-12-26 (night): plan, build, debug
Each round: find a real gap (evidence first), test, fix, run checks, push, watch CI.

### V. Things that break in real use
- [x] V01 App left open across a deploy (old chunk fails to load)
- [x] V02 Slow or failing network: every button shows progress and recovers
- [x] V03 Double taps and repeated submits create one thing only
- [x] V04 Unhandled promise rejections and swallowed errors
- [x] V05 Session expiry while the app is open
- [x] V06 Two tabs, or account switched in another tab
- [x] V07 Date edges: midnight, month and year end, other time zones

### W. Parity and safety
- [x] W01 Every input limit matches between SQL, real client, demo and form
- [x] W02 Every error code raised in SQL has a friendly message in three languages
- [x] W03 Every RPC: throttled where it writes, blocked users filtered where it reads people
- [x] W04 Data export and account deletion cover every table

### X. Code quality
- [-] X01 Review the largest files for bugs
- [x] X02 Unit coverage gaps in pure logic
- [x] X03 Re-render and memory: timers, subscriptions and listeners all cleaned up

### Y. Experience
- [x] Y01 Keyboard only pass
- [x] Y02 Focus returns to where it was after every dialog
- [x] Y03 Back button keeps list filters and scroll place

### F. Small features (no new server data)
- [x] F01 Timetable to phone calendar (.ics, weekly)
- [x] F02 "Draft" marker on a connection with an unsent message (already there)
- [x] F03 Study room: keep the screen on during focus (opt-in)
- [x] X04 Contract test: every database call in the real client matches the SQL (names and arguments)
- [x] X05 Tests for the Android back button, sign-in link and cross-tab settings
- [x] X06 Android app: links and QR codes use the public address; file buttons explain themselves (verified in code and tests, not on a phone)

## Run 2026-12-27: Android, then audits
### AA. Android share sheet
- [x] AA01 Share plugin: links open the phone's share sheet in the app
- [x] AA02 Calendar, profile card and data export go through the share sheet in the app (no "use the website" dead end)
- [x] AA03 `cap sync`, debug build, check the manifest the build produces
### AB. Walk-through on an emulator (demo build, nothing touches the live database)
- [ ] AB01 Sign up, log in, every tab; status and navigation bars clear of content (log in and every tab done; a full sign-up on the device not done)
- [x] AB02 Back button: dialogs, sheets, history, exit
- [ ] AB03 Keyboard: chat composer, forms, search stay visible (sign-up form done; chat composer and search not done)
- [x] AB04 Share, add to calendar, photo picker, location permission
- [x] AB05 Dark theme, large text, Kannada, rotate, offline
### AC. Read-only audits (agents), then fix what is confirmed
- [x] AC01 Behaviour that differs inside the Android web view
- [x] AC02 Real client vs demo backend: same inputs, same results
- [x] AC03 SQL of the unapplied migrations: access, privacy, rollback
- [x] AC04 Race conditions and stale state in pages and contexts

### AD. Confirmed by the audits
Android: [ ] terms link keeps the form  [ ] Google button stops spinning  [ ] sign-in errors shown  [ ] no service worker in the app  [ ] print hidden  [ ] vibrate permission  [-] links open the app (needs signing fingerprint: owner)
Stale state: [ ] error keeps loaded page  [ ] chat keeps messages  [ ] free-time under right name  [ ] admin tabs  [ ] state after accept/connect
Database/demo: [ ] live timer expiry  [ ] confession reveal  [ ] waitlist order  [ ] room host  [ ] search budget  [ ] delete signal  [ ] demo parity (photos, group, export)
Client: [ ] "Show more" past 50
