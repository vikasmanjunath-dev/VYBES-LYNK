# Task list from the 2026-12-25 scan (update 183+)
Status: [x] done · [ ] open · [O] needs the owner. Scope: student-facing UI unless said.

## A. Page identity and navigation (WCAG 2.4)
- [ ] 1 Per-route document.title, translated (all pages share "VYBES LYNK")
- [ ] 2 Keep the unread count prefix in that title
- [ ] 3 Titles on signed-out pages (login, signup, reset, join, legal, 404)
- [ ] 4 Move focus to #main on route change so screen readers announce the new page
- [ ] 5 Unit test for titles; 6 [ ] e2e check of title after navigation

## B. Language and dates (times ignore the chosen language)
- [ ] 7 ChatPage times  - [ ] 8 GroupChat times  - [ ] 9 ClubAnnouncements dates
- [ ] 10 TrustSections report date  - [ ] 11 AppShell "Until {date}" (literal + locale)
- [ ] 12 lib/boards when  - [ ] 13 lib/trust "New this month / Member since"  - [ ] 14 lib/activity date
- [ ] 15 MapPage live-until  - [ ] 16 SearchPage event dates
- [ ] 17 One shared formatter so this cannot drift again  - [ ] 18 Guard test forbidding toLocale*([]|undefined)

## C. English left in the UI
- [ ] 19 "Event posted" toast  - [ ] 20 "Circle created" toast  - [ ] 21 ID-photo "Sent" toast
- [ ] 22 SocialContext 'Someone' (4)  - [ ] 23 Dashboard 'Someone' (2)  - [ ] 24 ChatPage 'Chat' title
- [ ] 25 SocialContext notification texts  - [ ] 26 i18n review sheet regenerated
- [O] 27 Consent and Legal text stay English (D-105)  - [O] 28 Native HI/KN review

## D. Loading, empty and failed states
- [x] 29 Inbox (update 182)  - [ ] 30 Circle page official/club events failures hidden
- [ ] 31 Circles list official failure  - [ ] 32 Club announcements failure looks like none
- [ ] 33 Weekly digest says "nothing" when a source fails  - [ ] 34 Person page archetype failure (optional data: keep, confirm)
- [ ] 35 Share card vibe/verification failure  - [ ] 36 Chat reactions failure  - [ ] 37 Board votes/photos failure
- [ ] 38 Group chat unread failure  - [ ] 39 Social unread-count failure  - [ ] 40 Activity page before storage ready

## E. Forms and input
- [ ] 41 maxLength on every search box  - [ ] 42 maxLength on name (signup, onboarding, profile)
- [ ] 43 maxLength on USN  - [ ] 44 maxLength on phone and email  - [ ] 45 enterKeyHint="search" on search boxes
- [ ] 46 autoComplete on phone  - [ ] 47 autocapitalize/spellcheck off for email
- [ ] 48 Double-submit: check every submit button has loading/disabled  - [ ] 49 Delete-account field autocomplete off
- [ ] 50 Join-page copy failure gives no message

## F. Robustness
- [ ] 51 JoinPage "copied" timer cleared on unmount  - [ ] 52 Verification ID image has width/height or aspect
- [ ] 53 AuthContext getUserId rejection handled  - [ ] 54 Object URL revoke audit (ShareCard, Profile export)
- [ ] 55 Error boundary per route resets on navigation

## G. Accessibility sweep
- [ ] 56 Axe on every route, light and dark (extend a11y spec)  - [ ] 57 One h1 per route (assert)
- [ ] 58 Keyboard: tab order on dashboard and inbox  - [ ] 59 Tap targets >= 44px assert on main routes
- [ ] 60 Reduced motion honoured by new ButtonLink scale  - [ ] 61 aria-live on search result counts

## H. Records and gate
- [ ] 62 PRD_00 rows for 178-183  - [ ] 63 RELEASE_CHECKLIST lines  - [ ] 64 Full e2e  - [ ] 65 Size budget  - [ ] 66 Ledger/LOG

## Owner only
- [O] 67 Apply migrations ("apply it")  - [O] 68 Real phones  - [O] 69 Deploy  - [O] 70 Push/SMTP/Google config
