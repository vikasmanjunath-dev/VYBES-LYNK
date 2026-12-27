# Test inventory

> Generated from src/**/*.test.ts(x), e2e/*.spec.ts, supabase/tests/*.sql by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

| Layer | Files | Command |
|---|---|---|
| Unit and component (Vitest) | 208 | `npm test` |
| End to end (Playwright, demo mode) | 80 | `npm run test:e2e` |
| SQL (Postgres harness) | 48 | `npm run test:sql` |

## Unit and component

| File | Tests |
|---|---|
| `src/components/AppealForm.test.tsx` | 5 |
| `src/components/AppealsQueue.test.tsx` | 2 |
| `src/components/CharsLeft.test.tsx` | 1 |
| `src/components/Circle.test.tsx` | 6 |
| `src/components/CountdownChip.test.tsx` | 2 |
| `src/components/DailyPrompt.test.tsx` | 1 |
| `src/components/ErrorBoundary.test.tsx` | 2 |
| `src/components/FeedComposer.test.tsx` | 2 |
| `src/components/ForYou.test.tsx` | 3 |
| `src/components/FreeNow.test.tsx` | 5 |
| `src/components/Gate.test.tsx` | 1 |
| `src/components/GroupsSwitch.test.tsx` | 2 |
| `src/components/Highlight.test.tsx` | 8 |
| `src/components/InsightsPanel.test.tsx` | 2 |
| `src/components/InviteButton.test.tsx` | 1 |
| `src/components/ModeratorCard.test.tsx` | 5 |
| `src/components/QrCode.test.tsx` | 2 |
| `src/components/ReportPhotos.test.tsx` | 2 |
| `src/components/RequestAge.test.tsx` | 4 |
| `src/components/SafetyActions.test.tsx` | 4 |
| `src/components/SayHi.test.tsx` | 9 |
| `src/components/ShareLink.test.tsx` | 1 |
| `src/components/VerificationQueue.test.tsx` | 2 |
| `src/components/VerificationSection.test.tsx` | 6 |
| `src/components/VerifyMark.test.tsx` | 2 |
| `src/components/appShell.test.tsx` | 2 |
| `src/components/createForms.test.tsx` | 2 |
| `src/components/dialogSending.test.tsx` | 5 |
| `src/components/draftMarker.test.tsx` | 2 |
| `src/components/freeTogether.test.tsx` | 1 |
| `src/components/hiddenErrors.test.tsx` | 3 |
| `src/components/loadErrors.test.tsx` | 2 |
| `src/components/loadErrors2.test.tsx` | 3 |
| `src/components/map/PersonSheet.test.tsx` | 6 |
| `src/components/map/destroyMap.test.ts` | 1 |
| `src/components/map/pins.test.ts` | 9 |
| `src/components/map/sheet.test.ts` | 4 |
| `src/components/ui/Avatar.test.tsx` | 2 |
| `src/components/ui/ui.test.tsx` | 16 |
| `src/config/campus.test.ts` | 2 |
| `src/config/releaseCheck.test.ts` | 15 |
| `src/config/zones.test.ts` | 4 |
| `src/context/SocialContext.wrap.test.tsx` | 1 |
| `src/context/ToastContext.roles.test.tsx` | 1 |
| `src/context/presenceLang.test.tsx` | 1 |
| `src/context/toast.test.tsx` | 1 |
| `src/hooks/useAsync.test.tsx` | 4 |
| `src/hooks/useEarlier.test.ts` | 2 |
| `src/hooks/useKeepAwake.test.tsx` | 2 |
| `src/hooks/useLivePins.test.tsx` | 6 |
| `src/hooks/useLiveQuery.test.tsx` | 7 |
| `src/hooks/useSessionState.test.ts` | 2 |
| `src/hooks/useSessionState.test.tsx` | 2 |
| `src/hooks/useSignOut.test.tsx` | 1 |
| `src/hooks/useSingleFlight.test.tsx` | 1 |
| `src/hooks/useVerifiedOnly.test.ts` | 2 |
| `src/lib/activity.test.ts` | 6 |
| `src/lib/api/demoAnnounce.test.ts` | 4 |
| `src/lib/api/demoApi.test.ts` | 9 |
| `src/lib/api/demoAppeals.test.ts` | 3 |
| `src/lib/api/demoBoards.test.ts` | 11 |
| `src/lib/api/demoCircles.test.ts` | 9 |
| `src/lib/api/demoDelete.test.ts` | 2 |
| `src/lib/api/demoEventRunning.test.ts` | 2 |
| `src/lib/api/demoEvents.test.ts` | 14 |
| `src/lib/api/demoFeed.test.ts` | 7 |
| `src/lib/api/demoFeedShape.test.ts` | 1 |
| `src/lib/api/demoFeedSwitch.test.ts` | 1 |
| `src/lib/api/demoFeedback.test.ts` | 1 |
| `src/lib/api/demoGroup.test.ts` | 7 |
| `src/lib/api/demoMatch.test.ts` | 5 |
| `src/lib/api/demoModRace.test.ts` | 1 |
| `src/lib/api/demoMonitor.test.ts` | 4 |
| `src/lib/api/demoNoUsn.test.ts` | 3 |
| `src/lib/api/demoPhotoRevoke.test.ts` | 1 |
| `src/lib/api/demoReportMessage.test.ts` | 1 |
| `src/lib/api/demoRestricted.test.ts` | 1 |
| `src/lib/api/demoReviewFixes.test.ts` | 9 |
| `src/lib/api/demoSaved.test.ts` | 4 |
| `src/lib/api/demoScope.test.ts` | 2 |
| `src/lib/api/demoSearchBudget.test.ts` | 2 |
| `src/lib/api/demoStudy.test.ts` | 5 |
| `src/lib/api/demoSuggestions.test.ts` | 2 |
| `src/lib/api/demoTeamups.test.ts` | 7 |
| `src/lib/api/demoTrust.test.ts` | 4 |
| `src/lib/api/demoVerification.test.ts` | 3 |
| `src/lib/api/inPages.test.ts` | 3 |
| `src/lib/api/rpcContract.test.ts` | 2 |
| `src/lib/api/supabaseApi.test.ts` | 57 |
| `src/lib/badgeText.test.ts` | 3 |
| `src/lib/badges.test.ts` | 4 |
| `src/lib/boardNotes.test.ts` | 1 |
| `src/lib/boards.test.ts` | 6 |
| `src/lib/boardsExpiry.test.ts` | 1 |
| `src/lib/browserNotify.test.ts` | 3 |
| `src/lib/buttonNames.test.ts` | 1 |
| `src/lib/calendar.test.ts` | 2 |
| `src/lib/career.test.ts` | 4 |
| `src/lib/chatSearch.test.ts` | 4 |
| `src/lib/chatUnread.test.ts` | 3 |
| `src/lib/circleGoal.test.ts` | 2 |
| `src/lib/circleMembers.test.ts` | 1 |
| `src/lib/circles.test.ts` | 6 |
| `src/lib/completeness.test.ts` | 3 |
| `src/lib/connectionList.test.ts` | 2 |
| `src/lib/contrast.test.ts` | 3 |
| `src/lib/dailyPrompt.test.ts` | 2 |
| `src/lib/dateLang.test.ts` | 5 |
| `src/lib/dayLabel.test.ts` | 1 |
| `src/lib/deviceData.test.ts` | 1 |
| `src/lib/digest.test.ts` | 8 |
| `src/lib/docTitle.test.ts` | 2 |
| `src/lib/errorReport.test.ts` | 10 |
| `src/lib/errors.test.ts` | 4 |
| `src/lib/errorsLang.test.ts` | 2 |
| `src/lib/eventWeek.test.ts` | 5 |
| `src/lib/events.test.ts` | 12 |
| `src/lib/feed.test.ts` | 2 |
| `src/lib/filters.test.ts` | 12 |
| `src/lib/followTabs.test.ts` | 1 |
| `src/lib/freeNow.test.ts` | 3 |
| `src/lib/geo.test.ts` | 10 |
| `src/lib/i18n.test.ts` | 4 |
| `src/lib/i18nPlaceholders.test.ts` | 2 |
| `src/lib/ics.test.ts` | 10 |
| `src/lib/image.test.ts` | 3 |
| `src/lib/invite.test.ts` | 3 |
| `src/lib/labelsLang.test.ts` | 3 |
| `src/lib/linkify.test.tsx` | 4 |
| `src/lib/match.test.ts` | 10 |
| `src/lib/meetup.test.ts` | 5 |
| `src/lib/motionPref.test.ts` | 1 |
| `src/lib/native.test.ts` | 4 |
| `src/lib/nativeInit.test.ts` | 2 |
| `src/lib/nativeLinks.test.tsx` | 2 |
| `src/lib/nativeShare.test.ts` | 4 |
| `src/lib/newConnection.test.ts` | 5 |
| `src/lib/overlays.test.tsx` | 3 |
| `src/lib/pinStore.test.ts` | 5 |
| `src/lib/presence.test.ts` | 3 |
| `src/lib/push.test.ts` | 2 |
| `src/lib/pushDevice.test.ts` | 3 |
| `src/lib/pushRegister.test.ts` | 3 |
| `src/lib/pushSignOut.test.ts` | 4 |
| `src/lib/recent.test.ts` | 3 |
| `src/lib/reportReasons.test.ts` | 1 |
| `src/lib/reportWait.test.ts` | 7 |
| `src/lib/requestAge.test.ts` | 6 |
| `src/lib/requestMachine.test.ts` | 18 |
| `src/lib/returnTo.test.ts` | 2 |
| `src/lib/revealFocused.test.ts` | 1 |
| `src/lib/route.test.ts` | 1 |
| `src/lib/sayHi.test.ts` | 3 |
| `src/lib/scrollMemory.test.ts` | 3 |
| `src/lib/sendLoss.test.tsx` | 13 |
| `src/lib/sessionOwner.test.ts` | 2 |
| `src/lib/sessionState.test.ts` | 2 |
| `src/lib/share.test.ts` | 4 |
| `src/lib/shareCard.test.ts` | 5 |
| `src/lib/shortcuts.test.ts` | 1 |
| `src/lib/staleChunk.test.ts` | 2 |
| `src/lib/startsIn.test.ts` | 2 |
| `src/lib/studyTimer.test.ts` | 7 |
| `src/lib/teamups.test.ts` | 5 |
| `src/lib/text.test.ts` | 8 |
| `src/lib/textSize.test.ts` | 2 |
| `src/lib/theme.test.ts` | 2 |
| `src/lib/theme.test.tsx` | 2 |
| `src/lib/themeNative.test.ts` | 1 |
| `src/lib/throttle.test.ts` | 8 |
| `src/lib/toastTime.test.ts` | 2 |
| `src/lib/tools/batch2.test.ts` | 10 |
| `src/lib/tools/batch3.test.ts` | 6 |
| `src/lib/tools/batch4.test.ts` | 8 |
| `src/lib/tools/batch5.test.ts` | 10 |
| `src/lib/tools/registry.test.ts` | 2 |
| `src/lib/tools/store.test.ts` | 2 |
| `src/lib/tools/study.test.ts` | 5 |
| `src/lib/transitions.test.ts` | 1 |
| `src/lib/trust.test.ts` | 8 |
| `src/lib/trustText.test.ts` | 1 |
| `src/lib/validation.test.ts` | 18 |
| `src/lib/validationText.test.ts` | 2 |
| `src/lib/venueUrl.test.ts` | 4 |
| `src/lib/vibeQuiz.test.ts` | 7 |
| `src/lib/vibeQuizText.test.ts` | 2 |
| `src/lib/zones.test.ts` | 3 |
| `src/pages/AdminPage.lang.test.tsx` | 2 |
| `src/pages/AdminPage.photos.test.tsx` | 3 |
| `src/pages/AdminPage.tabs.test.tsx` | 1 |
| `src/pages/AdminPage.test.tsx` | 4 |
| `src/pages/EventsPage.test.tsx` | 2 |
| `src/pages/InboxPage.test.tsx` | 4 |
| `src/pages/SignupPage.test.tsx` | 3 |
| `src/pages/chatPoll.test.tsx` | 4 |
| `src/pages/ideas.test.tsx` | 15 |
| `src/pages/ideas2.test.tsx` | 3 |
| `src/pages/ideas3.test.tsx` | 5 |
| `src/pages/ideas4.test.tsx` | 7 |
| `src/pages/ideas5.test.tsx` | 7 |
| `src/pages/loadErrors.test.tsx` | 4 |
| `src/pages/staleRefresh.test.tsx` | 11 |
| `src/test/routes.test.tsx` | 4 |
| `src/tools/batch2.test.tsx` | 7 |
| `src/tools/batch3.test.tsx` | 10 |
| `src/tools/batch4.test.tsx` | 12 |
| `src/tools/batch5.test.tsx` | 12 |
| `src/tools/study.test.tsx` | 5 |

## End to end

| File | Tests |
|---|---|
| `e2e/a11y-detail.spec.ts` | 4 |
| `e2e/a11y-new.spec.ts` | 5 |
| `e2e/a11y.spec.ts` | 3 |
| `e2e/activity.spec.ts` | 1 |
| `e2e/allscreens.spec.ts` | 2 |
| `e2e/announce.spec.ts` | 1 |
| `e2e/appeals.spec.ts` | 1 |
| `e2e/badids.spec.ts` | 1 |
| `e2e/boards.spec.ts` | 5 |
| `e2e/busyareas.spec.ts` | 1 |
| `e2e/calendar.spec.ts` | 2 |
| `e2e/chatpolish.spec.ts` | 1 |
| `e2e/chatsearch.spec.ts` | 2 |
| `e2e/circlegoal.spec.ts` | 1 |
| `e2e/circlemembers.spec.ts` | 1 |
| `e2e/circles.spec.ts` | 1 |
| `e2e/composerdraft.spec.ts` | 1 |
| `e2e/composerfocus.spec.ts` | 2 |
| `e2e/csp.spec.ts` | 1 |
| `e2e/deletetraces.spec.ts` | 1 |
| `e2e/dialogkeys.spec.ts` | 2 |
| `e2e/dialogtext.spec.ts` | 1 |
| `e2e/digest.spec.ts` | 2 |
| `e2e/discovery.spec.ts` | 3 |
| `e2e/draftmark.spec.ts` | 3 |
| `e2e/eventdepth.spec.ts` | 1 |
| `e2e/events.spec.ts` | 2 |
| `e2e/eventsoon.spec.ts` | 1 |
| `e2e/feed.spec.ts` | 1 |
| `e2e/feedback.spec.ts` | 1 |
| `e2e/feedswitch.spec.ts` | 2 |
| `e2e/filterchips.spec.ts` | 6 |
| `e2e/flow.spec.ts` | 3 |
| `e2e/freenow.spec.ts` | 1 |
| `e2e/groupchat.spec.ts` | 3 |
| `e2e/groupreportphoto.spec.ts` | 1 |
| `e2e/inboxempty.spec.ts` | 2 |
| `e2e/language.spec.ts` | 2 |
| `e2e/loaderrors.spec.ts` | 4 |
| `e2e/longtext.spec.ts` | 2 |
| `e2e/match.spec.ts` | 1 |
| `e2e/matrix.spec.ts` | 1 |
| `e2e/meetup.spec.ts` | 1 |
| `e2e/modallock.spec.ts` | 1 |
| `e2e/modqueue.spec.ts` | 1 |
| `e2e/modtargets.spec.ts` | 1 |
| `e2e/newconn.spec.ts` | 1 |
| `e2e/newtag.spec.ts` | 1 |
| `e2e/noerrors.spec.ts` | 5 |
| `e2e/notfound.spec.ts` | 1 |
| `e2e/notify.spec.ts` | 1 |
| `e2e/nousn.spec.ts` | 1 |
| `e2e/nudge.spec.ts` | 1 |
| `e2e/overflow-lang.spec.ts` | 2 |
| `e2e/perf.spec.ts` | 2 |
| `e2e/polish.spec.ts` | 6 |
| `e2e/popuplang.spec.ts` | 1 |
| `e2e/profilecard.spec.ts` | 1 |
| `e2e/profiledraft.spec.ts` | 1 |
| `e2e/quality.spec.ts` | 1 |
| `e2e/reportphoto.spec.ts` | 1 |
| `e2e/requestage.spec.ts` | 1 |
| `e2e/resilience.spec.ts` | 4 |
| `e2e/returnto.spec.ts` | 1 |
| `e2e/sayhi.spec.ts` | 1 |
| `e2e/scrollback.spec.ts` | 1 |
| `e2e/search.spec.ts` | 1 |
| `e2e/searchenter.spec.ts` | 1 |
| `e2e/storagefull.spec.ts` | 2 |
| `e2e/study.spec.ts` | 3 |
| `e2e/tabrows.spec.ts` | 2 |
| `e2e/targets.spec.ts` | 1 |
| `e2e/teamups.spec.ts` | 1 |
| `e2e/textsize.spec.ts` | 2 |
| `e2e/tools.spec.ts` | 2 |
| `e2e/trust.spec.ts` | 1 |
| `e2e/verification.spec.ts` | 1 |
| `e2e/verifyqueue.spec.ts` | 1 |
| `e2e/visual.spec.ts` | 2 |
| `e2e/widths.spec.ts` | 2 |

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
| `supabase/tests/p35.sql` | Storage audit (scripts/ops/storage-audit.sql): passes on the real rules and catches a leaky one |
| `supabase/tests/p36.sql` | Restricted accounts (20261219) and the anonymous feed switch (20261220) |
| `supabase/tests/p37.sql` | User stories that had no direct proof: US-PRO-1 (a download holds only my data) and US-STU-1 (one timer for everyone) |
| `supabase/tests/p38.sql` | The retention periods promised in the Privacy Policy, checked by ageing records and running the clean-up jobs. |
| `supabase/tests/p39.sql` | Fixes from the review (20261225): restricted reads, reported photos, report alert, avatar overwrite |
| `supabase/tests/p4.sql` | ======================================================================= |
| `supabase/tests/p40.sql` | Campus scope of announcement deletion and board photos (20261218000000); the demo mirrors the first |
| `supabase/tests/p41.sql` | Campus isolation of the map and of confessions (20261226000000) |
| `supabase/tests/p42.sql` | Moderator day figures follow the campus clock (20261227000000) |
| `supabase/tests/p43.sql` | Review fixes, second round (20261228000000) |
| `supabase/tests/p44.sql` | Moderator history order (20261229000000) |
| `supabase/tests/p45.sql` | A running event can still be edited (20261229000100) |
| `supabase/tests/p46.sql` | A circle whose meet-up has passed can still be edited (20261229000200) |
| `supabase/tests/p47.sql` | A decided report is not decided again (20261229000300) |
| `supabase/tests/p6.sql` | ======================================================================= |
| `supabase/tests/p8.sql` | ======================================================================= |
| `supabase/tests/p9.sql` | ======================================================================= |
