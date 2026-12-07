# Code map

> Generated from src/** by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

One line per module, from its leading comment where it has one.

## `src/pages`

| File | Lines | Note |
|---|---|---|
| `ActivityPage.tsx` | 59 | Pop-ups, club notices and event reminders, kept on this device so a missed or switched-off pop-up can still be found. |
| `AdminPage.tsx` | 262 | Confessions: id of the post, so a moderator can (with a reason, logged) look up the author. |
| `AuthLayout.tsx` | 25 |  |
| `BoardsPage.tsx` | 133 | upvote counts for notes and photo paths for lost / found, fetched together once the list is known |
| `CalendarPage.tsx` | 47 | My calendar: the events I am going to, by day, with one-tap export to the phone calendar. |
| `ChatPage.tsx` | 268 | The divider is fixed when the chat is opened and stays put although the messages are marked read straight away. |
| `CirclePage.tsx` | 190 |  |
| `CirclesPage.tsx` | 89 |  |
| `DashboardPage.tsx` | 155 |  |
| `DesignPage.tsx` | 131 | Every component in light and dark, side by side. Public so it can be reviewed without signing in. |
| `EventPage.tsx` | 166 |  |
| `EventsPage.tsx` | 90 |  |
| `FeedPage.tsx` | 76 |  |
| `FindPage.tsx` | 146 |  |
| `ForgotPasswordPage.tsx` | 41 |  |
| `InboxPage.tsx` | 84 | One place for everything waiting on you, built live from requests, chats, events you are going to, and your own verification. |
| `JoinPage.tsx` | 42 | Public poster page: scan to open sign-up. Print it for orientation day. The code holds the app address only, no tracking id. |
| `LegalPage.tsx` | 158 |  |
| `LoginPage.tsx` | 60 | AuthProvider picks up the new session and the route guard redirects. |
| `MapPage.tsx` | 319 | refetch right after my own live state changes so my pin appears/disappears promptly |
| `OnboardingPage.tsx` | 93 | Second step for accounts created with Google: the details the database needs before the account becomes visible. |
| `PersonPage.tsx` | 90 |  |
| `ProfilePage.tsx` | 409 | Unsaved edits survive moving to another screen (this tab only, per account, cleared at log out). |
| `ResetPasswordPage.tsx` | 49 | Landing page of the emailed reset link (Supabase signs the user in with a recovery session). |
| `SafetyPage.tsx` | 62 | Public page: who moderates, how fast they answer, and who to call when something cannot wait. |
| `SearchPage.tsx` | 94 | One box over people, circles, events and teamups. Each area is its own request; one failing does not hide the rest. |
| `SignupPage.tsx` | 107 |  |
| `StudyPage.tsx` | 20 |  |
| `TeamupPage.tsx` | 192 |  |
| `TeamupsPage.tsx` | 87 |  |

## `src/components`

| File | Lines | Note |
|---|---|---|
| `AppealForm.tsx` | 33 | Shown on the "restricted" screen: ask a moderator to look again. |
| `AppealsQueue.tsx` | 66 | Moderation > Appeals: people asking for a suspension or ban to be reviewed. Oldest first. |
| `BoardCard.tsx` | 77 | A board post. Others contact the author through their profile (Connect); the author can close or reopen their own post. |
| `BoardEditor.tsx` | 69 | New board post. Contact happens through Connect, so there is no phone or email field. |
| `CharsLeft.tsx` | 7 | Shown only in the last 100 characters of a limit, so the box stays clean the rest of the time. |
| `ChatPhoto.tsx` | 115 | eslint-disable-next-line react-hooks/exhaustive-deps |
| `CircleCard.tsx` | 33 | Browse-list card. The whole card is one link to the circle; joining happens on the circle page (one clear place for the rules). |
| `CircleEditor.tsx` | 65 | Create a circle (no `circle`) or edit one (owner: all fields; moderator: everything except the topic). |
| `ClearFilters.tsx` | 11 | Filters are remembered between visits, so say when one is on and offer one tap to drop them. |
| `ClubAnnouncements.tsx` | 66 | Short club notices for members (14 days). Owners and moderators of official clubs can post and pin. |
| `ClubNotices.tsx` | 36 | Dashboard card: the latest notices from the official clubs I am in. Hidden when there are none. |
| `ConfigError.tsx` | 13 | Shown instead of the app when a REAL production build is missing required configuration (see src/config/releaseCheck.ts). |
| `ConsentDialog.tsx` | 47 | Shown before the first-ever location share. Nothing is read until the person agrees. |
| `DailyPrompt.tsx` | 42 | One light question a day. Answering adds that interest to your profile, which improves your suggestions. |
| `DayMark.tsx` | 9 |  |
| `DeviceDataSection.tsx` | 22 | Shows how much the app remembers on this device (drafts, filters, recent searches) and wipes it in one tap. |
| `EarlierButton.tsx` | 21 | Loads the previous page and keeps the messages you were looking at where they are. |
| `ErrorBoundary.tsx` | 32 | Last-resort screen: an uncaught render error must never leave a blank page. |
| `EventCard.tsx` | 33 | Browse-list card; the whole card is one link to the event. |
| `EventCheckIn.tsx` | 90 | Check-in opens an hour before the start and closes an hour after the end (same window as the server). |
| `EventEditor.tsx` | 78 | Create an event (no `event`) or edit one: the host can change everything except the title and category. |
| `EventsSoon.tsx` | 40 | Dashboard card for events I am going to that start within 3 hours or are on now. In-app only, nothing is sent; hidden when empty. |
| `FeedAdmin.tsx` | 78 | Moderation > Feed: confessions are checked here before anyone sees them. Text only: no author is shown. |
| `FeedCards.tsx` | 129 | The library's "5h left" in the chosen language. |
| `FeedComposer.tsx` | 77 | One dialog for the three kinds of feed post. |
| `FeedbackInbox.tsx` | 49 | Moderation > Feedback: notes people sent from their profile. Newest first; "Done" closes one. |
| `FeedbackSection.tsx` | 43 | Profile > Send feedback. The screen the person came from is attached so a bug report says where it happened. |
| `ForYou.tsx` | 43 | Ranked suggestions with reasons. `max` caps how many are shown (Dashboard shows 3). |
| `GoogleButton.tsx` | 24 | "Continue with Google" (hidden in demo mode, where there is no auth server). |
| `GroupChat.tsx` | 178 | Chat for the people in a circle, an event or an accepted team-up. Render it only for members. |
| `GroupsSwitch.tsx` | 16 | Circles, Team-ups, Events, Boards, Feed and Study share one tab: this switches between them. |
| `InsightsPanel.tsx` | 70 | Bars for one metric. The numbers are also in the accessible name, so the chart is never the only way to read them. |
| `JumpButton.tsx` | 24 | Floating "Jump to latest" button of a chat, with a count of the messages that arrived while you were scrolled up. |
| `MatchSheet.tsx` | 29 | Itemised "why this match?": every row is something both people can already see on each other's profile. No USN, email or phone. |
| `MeetupShare.tsx` | 56 | Composes a safety note for the student to send themselves. Nothing is stored or sent from here. |
| `MentorMatches.tsx` | 32 | Shown on Boards when one of my open mentor posts has a match on the same subject. Same branch and more senior people come first. |
| `PersonCard.tsx` | 58 | Find-page card. Never shows USN, email or phone. |
| `ProfileNudge.tsx` | 27 | Dashboard card that points at the next missing profile detail. Gone when complete or dismissed (this device). |
| `QrCode.tsx` | 20 | QR code drawn as an inline SVG path on a white card with a 4-module quiet zone. Built on the device; nothing is sent anywhere. |
| `RelationActions.tsx` | 124 | Show the Unconnect option when connected (profile page). |
| `SafetyActions.tsx` | 161 | Block + Report, available on every profile and card, behind one "More" button (each opens its own confirmation). |
| `SavedSearches.tsx` | 52 | Saved people searches: tap to re-run, x to delete. Synced across devices, max 10. |
| `ShareCard.tsx` | 72 | Profile > Share my card: a picture of your profile with a QR code, made on this phone. Only the parts you switch on are drawn. |
| `ShareLink.tsx` | 23 | Share this page: the phone's share sheet, or copy the link. The link only opens for signed-in students of the campus. |
| `StudyRooms.tsx` | 159 | Ticks once a second so every phone shows the same countdown (derived from the room's start time). |
| `SuggestionCard.tsx` | 48 | A suggested person with the reasons, so "why am I seeing this?" is always answered. Never shows USN, email or phone. |
| `TagInput.tsx` | 56 | Free-text tag input with tappable suggestions. Tags are lower-cased and de-duplicated. |
| `TeamupCard.tsx` | 35 | Browse-list card; the whole card is one link to the post. |
| `TeamupEditor.tsx` | 76 | Create a post (no `post`) or edit one: the author can change the details and the number of places only. |
| `TimetablePanel.tsx` | 132 |  |
| `TrustSections.tsx` | 107 | Daily window with no pop-ups. Stored on this device only; unread counts and badges still update. |
| `VerificationQueue.tsx` | 108 | Moderation > Verify: students who asked a moderator to verify them. Oldest first; overdue ones are flagged. |
| `VerificationSection.tsx` | 200 | Profile > Verification. Nothing here blocks anything: unverified students simply show a red "!" next to their name. |
| `VerifyMark.tsx` | 37 |  |
| `VibeArchetype.tsx` | 18 | "The Night-Shift Builder": the quiz archetype for a person. Unknown or missing results render nothing. |
| `VibeQuiz.tsx` | 70 | 12 tap-to-answer questions that fill vibes and interests and give an archetype. Existing choices are kept first; the person can edit everyth |
| `WeeklyDigest.tsx` | 49 | "Your week": one in-app card per week with what is waiting or coming up. No email, no push; dismiss it and it stays away until next Monday. |

## `src/components/ui`

| File | Lines | Note |
|---|---|---|
| `Avatar.tsx` | 56 | Curated, AA-contrast iOS-style system-colour gradients (white initials on top), picked deterministically from the id. |
| `Button.tsx` | 55 | iOS button styles: filled, tinted, plain, plus tinted destructive. |
| `Chip.tsx` | 69 | iOS segmented control. Options are mutually exclusive; the active segment is a raised white pill. |
| `Feedback.tsx` | 52 |  |
| `Field.tsx` | 52 |  |
| `Modal.tsx` | 73 | "sheet" slides up from the bottom on phones. |
| `Toggle.tsx` | 28 | iOS switch: 51 x 31 pt, green when on, white knob with a soft shadow. |

## `src/components/layout`

| File | Lines | Note |
|---|---|---|
| `AppShell.tsx` | 230 | Team-ups, events and boards live under the Circles tab ("groups") |
| `Logo.tsx` | 9 |  |
| `Page.tsx` | 53 |  |

## `src/components/map`

| File | Lines | Note |
|---|---|---|
| `CampusMap.tsx` | 297 | me = blue dot, friend (connected) = green, requested = orange, other = no dot. |
| `PersonSheet.tsx` | 148 | Reports the visible fraction of the sheet so map controls can sit above it. |
| `sheet.ts` | 17 | Bottom-sheet detents as fractions of the visible map height. |

## `src/context`

| File | Lines | Note |
|---|---|---|
| `AuthContext.tsx` | 97 | null while unknown; true for a Google account that has not finished the onboarding form. |
| `PresenceContext.tsx` | 187 | When going live ends on its own (ms), or null. |
| `SocialContext.tsx` | 164 | Cached profiles of everyone I have a request/connection with. |
| `ToastContext.tsx` | 71 |  |

## `src/hooks`

| File | Lines | Note |
|---|---|---|
| `useActivity.ts` | 18 | The device's activity log for this person, newest first, plus how many entries are newer than the last visit to the Activity page. |
| `useAsync.ts` | 50 | Runs `fn` on mount and whenever `deps` change; keeps the previous data while reloading. |
| `useEarlier.ts` | 43 | Older pages first, then the live page; a message present in both is shown once. |
| `useGroupUnread.ts` | 13 | Groups (circle, event, team-up chats) with messages I have not read. Refreshes every minute while the app is open. |
| `useLivePins.ts` | 51 | A full snapshot at least this often: it also picks up people who hid from me, blocked me or were sanctioned (deltas cannot say so without le |
| `useLiveQuery.ts` | 74 | Poll cadence: fast while the person is using the app, slow when idle, none while the tab is hidden. |
| `useOnline.ts` | 18 | True while the browser believes it has a connection. Re-renders on change. |
| `useSessionState.ts` | 34 |  |
| `useSignOut.ts` | 12 | Log out from a button: a failure (offline, server error) is shown instead of being lost. |
| `useT.ts` | 10 | `const { t, lang, setLang } = useT()`; re-renders when the language changes or its words arrive. |
| `useVerifiedOnly.ts` | 23 | When `on`, keeps only people with a verification level above 'none'. Unknown levels are hidden until answered. Never changes the data itself |

## `src/lib`

| File | Lines | Note |
|---|---|---|
| `activity.ts` | 74 | Device-local activity log: pop-ups, club notices and event reminders, kept so a missed or switched-off pop-up can still be found. Last 30, t |
| `badgeText.ts` | 34 | Translation key for a card badge written by phaseBadge / statusBadge. |
| `badges.ts` | 33 | For badges earned by count: how far along. |
| `boards.ts` | 83 | Early feedback only: the server applies the same limits and is the authority. `year` = the author's study year (mentor offers need year 3+). |
| `browserNotify.ts` | 13 | Optional device alerts while the app is open in a background tab. No server push: nothing leaves the device. |
| `calendar.ts` | 21 | Events whose times overlap another one. No end time counts as one hour, the same as the calendar export. |
| `career.ts` | 14 | Pay-to-apply and chat-app wording that real placement offices never use. Same pattern as private.career_scam in the database. |
| `chatUnread.ts` | 20 | Where the "New messages" line goes: the oldest message from the other person that I had not read when I opened the chat. |
| `circles.ts` | 53 | Early feedback only: the server applies the same limits and is the authority. Returns an error message or null. |
| `completeness.ts` | 21 | What a profile still lacks, in the order we suggest doing it. Pure so the rules are testable. |
| `connectionList.ts` | 7 | The dashboard list: people with unread messages first (order otherwise unchanged), filtered by name once the list is long. |
| `dailyPrompt.ts` | 18 | Same question for everyone on the same calendar day (local time). |
| `dayLabel.ts` | 10 | Day heading for a chat message, or null when it is on the same local day as the one before it. |
| `deviceData.ts` | 22 | Activity traces this app keeps on the device (not settings, and not safety rate limits). Listed so people can see and wipe them. |
| `digest.ts` | 57 | ISO-8601 week key ("2026-W46"): the digest shows once per week until dismissed. Weeks start on Monday. |
| `errorReport.ts` | 98 |  |
| `errors.ts` | 127 | Turns anything thrown (ApiError, Supabase error, fetch failure) into an ApiError. |
| `events.ts` | 111 | <input type="datetime-local"> uses local wall-clock text with no zone: convert both ways. |
| `feed.ts` | 34 | White text must stay readable: every gradient is dark enough for 4.5:1. |
| `filters.ts` | 79 | Make any stored/untrusted object a valid PeopleFilters (unknown keys dropped, bad values reset). |
| `geo.ts` | 51 | ~10 m at campus latitudes. Mirrors round(x, 4) in the SQL. |
| `i18n.hi.ts` | 26 |  |
| `i18n.kn.ts` | 26 |  |
| `i18n.ts` | 69 |  |
| `ics.ts` | 34 | RFC 5545 lines are folded at 75 octets (approximated by characters, which is safe for the ASCII-heavy fields used here). |
| `image.ts` | 58 | Downscales an image file to at most `max` px (keeps aspect ratio) and returns a JPEG/PNG/WebP blob. |
| `invite.ts` | 5 | The address people scan or share: the sign-up page of this deployment. No tracking parameters. |
| `match.ts` | 75 | Short, human reasons behind a suggestion, most specific first. Every item is something both people can already see. |
| `meetup.ts` | 59 |  |
| `motion.tsx` | 57 | Motion tokens (spec). Only transform + opacity are animated. |
| `motionFeatures.ts` | 3 |  |
| `motionPref.ts` | 21 | In-app "Reduce motion" override. Off means follow the device setting (prefers-reduced-motion); on forces calm motion everywhere. |
| `native.ts` | 24 | True inside the Android / iOS app (Capacitor shell), false in a normal browser. |
| `nativeInit.ts` | 21 | One-time setup inside the mobile app: status bar, splash, Android back button, and the Google sign-in return link. No-op in a browser. |
| `pinStore.ts` | 36 | Client copy of the map: applies snapshots and deltas from `active_pins`. Pure, so it can be unit-tested. |
| `push.ts` | 29 | A notification may only open a screen of this app. "//host" and "/\\host" both leave it, so they are refused. |
| `qr.ts` | 11 | QR modules (true = dark) for a text, medium error correction. Built on the device. |
| `reactions.ts` | 20 | Reactions on one message, in the fixed order, with my own marked. |
| `recent.ts` | 26 | Device-local "recent searches" for Find. Names only (a USN is never stored), newest first, at most 5, per signed-in user. |
| `requestMachine.ts` | 109 |  |
| `route.ts` | 10 | The last screen the person was on before the current one (tab switches included), so "Send feedback" can say where it happened. |
| `scrollMemory.ts` | 18 | Where each history entry was scrolled to, so Back returns you to the same spot. In memory only. |
| `sessionState.ts` | 26 | Per-tab state that survives navigating away and back (drafts, Find filters). Cleared when the tab closes or the person logs out. |
| `shareCard.ts` | 91 | Link a scanner opens: the person's profile (needs a college login, and follows their privacy settings). |
| `shortcuts.ts` | 7 | "/" opens search, unless the person is typing, holding a modifier, or a dialog is open. |
| `staleChunk.ts` | 17 | After a deploy, a tab opened earlier asks for page files that no longer exist. One reload fetches the new app. |
| `studyTimer.ts` | 20 | Shared study timer. Nothing is stored per tick: every phone works the phase out from the room's start time, so everyone sees the same thing. |
| `teamups.ts` | 52 | Early feedback only: the server applies the same limits and is the authority. |
| `text.ts` | 35 |  |
| `textSize.ts` | 25 | Device-local text size. Every size in the app is in rem, so scaling the root size scales the whole interface. |
| `theme.ts` | 36 |  |
| `throttle.ts` | 61 | Leading + trailing throttle: runs at once, then at most once per `ms`. Unlike a trailing debounce it cannot starve under a steady stream of  |
| `timetable.ts` | 39 | Free-time windows are looked for Mon-Sat, 08:00-19:00, 30 minutes or longer (same as the SQL). |
| `trust.ts` | 110 | Facts the profile already shows, nothing more: when they joined and whether the profile is filled in. |
| `types.ts` | 457 | null when the person hides their age. |
| `validation.ts` | 87 |  |
| `validationText.ts` | 31 | The validators in lib write English; this finds the same sentence in the chosen language. Unknown text passes through. |
| `verifyCache.ts` | 42 | Batches "who is verified?" lookups made in the same tick into one request and keeps answers for a few minutes. |
| `vibeQuiz.ts` | 107 | Twelve quick tap questions. Each answer adds vibes and interests; nothing else is read or stored. |
| `zones.ts` | 31 |  |

## `src/lib/api`

| File | Lines | Note |
|---|---|---|
| `demoApi.ts` | 1249 |  |
| `demoBoards.ts` | 256 |  |
| `demoCircles.ts` | 282 |  |
| `demoEvents.ts` | 435 |  |
| `demoFeed.ts` | 210 | The campus feed in demo mode: same rules as the SQL (see supabase/migrations/20261205000000_campus_feed.sql). State lives in localStorage so |
| `demoMatch.ts` | 69 |  |
| `demoMonitor.ts` | 58 | Error monitoring and insights in demo mode (rules mirror supabase/migrations/20261209000000_monitoring.sql). No user id is ever stored. |
| `demoStudy.ts` | 126 | Study rooms and timetables in demo mode (rules mirror supabase/migrations/20261206000000_study_timetable_mentor.sql). localStorage so two ta |
| `demoTeamups.ts` | 294 |  |
| `demoTrust.ts` | 51 |  |
| `index.ts` | 15 | The single backend used by the whole app. Demo mode needs no server at all. |
| `supabaseApi.ts` | 687 | Unwraps a Supabase response, converting errors to ApiError. |
| `types.ts` | 345 | Starts the Google OAuth redirect (supabase mode only). |
