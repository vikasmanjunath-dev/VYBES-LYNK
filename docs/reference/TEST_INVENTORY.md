# Test inventory

> Generated from src/**/*.test.ts(x), e2e/*.spec.ts, supabase/tests/*.sql by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

| Layer | Files | Command |
|---|---|---|
| Unit and component (Vitest) | 94 | `npm test` |
| End to end (Playwright, demo mode) | 44 | `npm run test:e2e` |
| SQL (Postgres harness) | 35 | `npm run test:sql` |

## Unit and component

| File | Tests |
|---|---|
| `src/components/CharsLeft.test.tsx` | 1 |
| `src/components/Circle.test.tsx` | 6 |
| `src/components/ErrorBoundary.test.tsx` | 2 |
| `src/components/FeedComposer.test.tsx` | 2 |
| `src/components/InsightsPanel.test.tsx` | 1 |
| `src/components/QrCode.test.tsx` | 2 |
| `src/components/SafetyActions.test.tsx` | 4 |
| `src/components/ShareLink.test.tsx` | 1 |
| `src/components/VerifyMark.test.tsx` | 2 |
| `src/components/map/PersonSheet.test.tsx` | 6 |
| `src/components/map/pins.test.ts` | 9 |
| `src/components/map/sheet.test.ts` | 4 |
| `src/components/ui/ui.test.tsx` | 11 |
| `src/config/campus.test.ts` | 2 |
| `src/config/releaseCheck.test.ts` | 13 |
| `src/config/zones.test.ts` | 4 |
| `src/hooks/useAsync.test.tsx` | 4 |
| `src/hooks/useEarlier.test.ts` | 2 |
| `src/hooks/useLivePins.test.tsx` | 6 |
| `src/hooks/useLiveQuery.test.tsx` | 7 |
| `src/hooks/useSessionState.test.ts` | 2 |
| `src/hooks/useSessionState.test.tsx` | 2 |
| `src/hooks/useSignOut.test.tsx` | 1 |
| `src/lib/activity.test.ts` | 6 |
| `src/lib/api/demoAnnounce.test.ts` | 4 |
| `src/lib/api/demoApi.test.ts` | 8 |
| `src/lib/api/demoBoards.test.ts` | 11 |
| `src/lib/api/demoCircles.test.ts` | 9 |
| `src/lib/api/demoEvents.test.ts` | 14 |
| `src/lib/api/demoFeed.test.ts` | 7 |
| `src/lib/api/demoFeedback.test.ts` | 1 |
| `src/lib/api/demoGroup.test.ts` | 4 |
| `src/lib/api/demoMatch.test.ts` | 5 |
| `src/lib/api/demoMonitor.test.ts` | 3 |
| `src/lib/api/demoReportMessage.test.ts` | 1 |
| `src/lib/api/demoSaved.test.ts` | 4 |
| `src/lib/api/demoStudy.test.ts` | 5 |
| `src/lib/api/demoSuggestions.test.ts` | 2 |
| `src/lib/api/demoTeamups.test.ts` | 7 |
| `src/lib/api/demoTrust.test.ts` | 4 |
| `src/lib/api/demoVerification.test.ts` | 3 |
| `src/lib/api/supabaseApi.test.ts` | 50 |
| `src/lib/badgeText.test.ts` | 3 |
| `src/lib/badges.test.ts` | 4 |
| `src/lib/boards.test.ts` | 6 |
| `src/lib/boardsExpiry.test.ts` | 1 |
| `src/lib/calendar.test.ts` | 2 |
| `src/lib/career.test.ts` | 4 |
| `src/lib/chatUnread.test.ts` | 3 |
| `src/lib/circleMembers.test.ts` | 1 |
| `src/lib/circles.test.ts` | 6 |
| `src/lib/completeness.test.ts` | 3 |
| `src/lib/connectionList.test.ts` | 2 |
| `src/lib/dayLabel.test.ts` | 1 |
| `src/lib/deviceData.test.ts` | 1 |
| `src/lib/digest.test.ts` | 7 |
| `src/lib/errorReport.test.ts` | 10 |
| `src/lib/errors.test.ts` | 4 |
| `src/lib/errorsLang.test.ts` | 2 |
| `src/lib/events.test.ts` | 11 |
| `src/lib/feed.test.ts` | 2 |
| `src/lib/filters.test.ts` | 12 |
| `src/lib/geo.test.ts` | 10 |
| `src/lib/i18n.test.ts` | 4 |
| `src/lib/ics.test.ts` | 2 |
| `src/lib/invite.test.ts` | 2 |
| `src/lib/match.test.ts` | 9 |
| `src/lib/meetup.test.ts` | 5 |
| `src/lib/motionPref.test.ts` | 1 |
| `src/lib/native.test.ts` | 4 |
| `src/lib/pinStore.test.ts` | 5 |
| `src/lib/presence.test.ts` | 3 |
| `src/lib/push.test.ts` | 2 |
| `src/lib/recent.test.ts` | 3 |
| `src/lib/requestMachine.test.ts` | 18 |
| `src/lib/route.test.ts` | 1 |
| `src/lib/scrollMemory.test.ts` | 2 |
| `src/lib/sessionState.test.ts` | 2 |
| `src/lib/shareCard.test.ts` | 4 |
| `src/lib/shortcuts.test.ts` | 1 |
| `src/lib/staleChunk.test.ts` | 2 |
| `src/lib/studyTimer.test.ts` | 7 |
| `src/lib/teamups.test.ts` | 5 |
| `src/lib/text.test.ts` | 8 |
| `src/lib/textSize.test.ts` | 2 |
| `src/lib/theme.test.ts` | 2 |
| `src/lib/throttle.test.ts` | 8 |
| `src/lib/transitions.test.ts` | 1 |
| `src/lib/trust.test.ts` | 8 |
| `src/lib/validation.test.ts` | 17 |
| `src/lib/validationText.test.ts` | 2 |
| `src/lib/vibeQuiz.test.ts` | 7 |
| `src/lib/zones.test.ts` | 3 |
| `src/pages/SignupPage.test.tsx` | 3 |

## End to end

| File | Tests |
|---|---|
| `e2e/a11y-new.spec.ts` | 5 |
| `e2e/a11y.spec.ts` | 3 |
| `e2e/activity.spec.ts` | 1 |
| `e2e/announce.spec.ts` | 1 |
| `e2e/boards.spec.ts` | 5 |
| `e2e/busyareas.spec.ts` | 1 |
| `e2e/calendar.spec.ts` | 1 |
| `e2e/chatpolish.spec.ts` | 1 |
| `e2e/circlemembers.spec.ts` | 1 |
| `e2e/circles.spec.ts` | 1 |
| `e2e/composerdraft.spec.ts` | 1 |
| `e2e/csp.spec.ts` | 1 |
| `e2e/deletetraces.spec.ts` | 1 |
| `e2e/digest.spec.ts` | 2 |
| `e2e/discovery.spec.ts` | 3 |
| `e2e/eventdepth.spec.ts` | 1 |
| `e2e/events.spec.ts` | 2 |
| `e2e/eventsoon.spec.ts` | 1 |
| `e2e/feed.spec.ts` | 1 |
| `e2e/feedback.spec.ts` | 1 |
| `e2e/flow.spec.ts` | 3 |
| `e2e/groupchat.spec.ts` | 3 |
| `e2e/language.spec.ts` | 2 |
| `e2e/match.spec.ts` | 1 |
| `e2e/matrix.spec.ts` | 1 |
| `e2e/meetup.spec.ts` | 1 |
| `e2e/noerrors.spec.ts` | 5 |
| `e2e/notify.spec.ts` | 1 |
| `e2e/nudge.spec.ts` | 1 |
| `e2e/perf.spec.ts` | 2 |
| `e2e/profilecard.spec.ts` | 1 |
| `e2e/profiledraft.spec.ts` | 1 |
| `e2e/quality.spec.ts` | 1 |
| `e2e/resilience.spec.ts` | 4 |
| `e2e/scrollback.spec.ts` | 1 |
| `e2e/search.spec.ts` | 1 |
| `e2e/searchenter.spec.ts` | 1 |
| `e2e/study.spec.ts` | 3 |
| `e2e/targets.spec.ts` | 1 |
| `e2e/teamups.spec.ts` | 1 |
| `e2e/textsize.spec.ts` | 2 |
| `e2e/trust.spec.ts` | 1 |
| `e2e/verification.spec.ts` | 1 |
| `e2e/visual.spec.ts` | 2 |

## SQL

| File | First comment |
|---|---|
| `supabase/tests/g1.sql` | ======================================================================= |
| `supabase/tests/g2.sql` | ======================================================================= |
| `supabase/tests/g3.sql` | ======================================================================= |
| `supabase/tests/p1.sql` | ======================================================================= |
| `supabase/tests/p10.sql` | ======================================================================= |
| `supabase/tests/p11.sql` | New board kinds: study_now, canteen_split, skill_swap (migration 20261124000000) |
| `supabase/tests/p12.sql` | Group chat, mute, appeals, export, device tokens (migration 20261125000000) |
| `supabase/tests/p13.sql` | Group chat depth (migration 20261126000000) |
| `supabase/tests/p14.sql` | Photo messages (migration 20261127000000) |
| `supabase/tests/p15.sql` | Saved searches (migration 20261128000000) |
| `supabase/tests/p16.sql` | Vibe results (migration 20261129000000) |
| `supabase/tests/p17.sql` | Live timer (migration 20261130000000) |
| `supabase/tests/p18.sql` | Events depth (migration 20261201000000): waitlist, check-in, stats, official clubs |
| `supabase/tests/p19.sql` | Boards depth (migration 20261202000000): note upvotes, lost/found photos |
| `supabase/tests/p2.sql` | ======================================================================= |
| `supabase/tests/p20.sql` | Verification ID photo + stats (migration 20261203000000) |
| `supabase/tests/p21.sql` | Milestones (migration 20261204000000) |
| `supabase/tests/p22.sql` | Campus feed (migration 20261205000000) |
| `supabase/tests/p23.sql` | Study rooms, timetable overlap, mentor matching (migration 20261206000000) |
| `supabase/tests/p24.sql` | Placement and internship boards (migration 20261207000000) |
| `supabase/tests/p25.sql` | Multi-campus: a student on another campus must see nothing of campus A, and the other way round (migration 20261208000000) |
| `supabase/tests/p26.sql` | Error monitoring and insights (migration 20261209000000) |
| `supabase/tests/p27.sql` | Club announcements (migration 20261210000000) |
| `supabase/tests/p28.sql` | Report a single chat message (migration 20261211000000) |
| `supabase/tests/p29.sql` | Announcement feed (migration 20261212000000) |
| `supabase/tests/p3.sql` | ======================================================================= |
| `supabase/tests/p30.sql` | In-app feedback (migration 20261214000000) |
| `supabase/tests/p31.sql` | Per-campus admin scope A+B (migrations 20261215000000, 20261216000000) |
| `supabase/tests/p32.sql` | Per-campus admin scope C: content queues (migration 20261217000000) |
| `supabase/tests/p33.sql` | Per-campus admin scope D+E (migration 20261218000000) and the guard against new unscoped admin checks |
| `supabase/tests/p34.sql` | Pilot KR queries (scripts/ops/kr-queries.sql) return the expected numbers for a known data set |
| `supabase/tests/p4.sql` | ======================================================================= |
| `supabase/tests/p6.sql` | ======================================================================= |
| `supabase/tests/p8.sql` | ======================================================================= |
| `supabase/tests/p9.sql` | ======================================================================= |
