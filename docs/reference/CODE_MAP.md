# Code map

> Generated from src/** by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

One line per module, from its leading comment where it has one.

## `src/pages`

| File | Lines | Note |
|---|---|---|
| `ActivityPage.tsx` | 60 | Pop-ups, club notices and event reminders, kept on this device so a missed or switched-off pop-up can still be found. |
| `AdminPage.tsx` | 341 | Open reports per queue. A queue this person may not read, or that failed, simply has no number. |
| `AuthLayout.tsx` | 27 |  |
| `BoardsPage.tsx` | 162 | a link from search or a shared post: show it whatever was filtered before |
| `CalendarPage.tsx` | 52 | My calendar: the events I am going to, by day, with one-tap export to the phone calendar. |
| `ChatPage.tsx` | 304 | Messages and errors carry the chat they belong to, so switching chats never shows the previous conversation. |
| `CirclePage.tsx` | 214 | A failed background refresh leaves the loaded page (and any open editor or chat) alone. |
| `CirclesPage.tsx` | 107 | Silent on purpose: this list only adds the "official" badge to cards. |
| `DashboardPage.tsx` | 188 |  |
| `DesignPage.tsx` | 131 | Every component in light and dark, side by side. Public so it can be reviewed without signing in. |
| `EventPage.tsx` | 182 | A failed background refresh leaves the loaded page (and any open editor or chat) alone. |
| `EventsPage.tsx` | 110 | Rows loaded for these filters stay up when a refresh fails; rows of other filters are never shown as the answer to a failed request. |
| `FeedPage.tsx` | 91 | Posts of this tab stay up when a refresh fails; another tab's posts are never shown as the answer to a failed request. |
| `FindPage.tsx` | 165 | tapped on a profile: that interest is the only filter; the address is then plain so Back and reload keep later changes |
| `ForgotPasswordPage.tsx` | 41 |  |
| `InboxPage.tsx` | 120 | One place for everything waiting on you, built live from requests, chats, events you are going to, and your own verification. |
| `JoinPage.tsx` | 44 | Public poster page: scan to open sign-up. Print it for orientation day. The code holds the app address only, no tracking id. |
| `LegalPage.tsx` | 169 |  |
| `LoginPage.tsx` | 61 | AuthProvider picks up the new session and the route guard redirects. |
| `MapPage.tsx` | 328 | refetch right after my own live state changes so my pin appears/disappears promptly |
| `OnboardingPage.tsx` | 93 | Second step for accounts created with Google: the details the database needs before the account becomes visible. |
| `PersonPage.tsx` | 97 |  |
| `ProfilePage.tsx` | 405 | Row of shortcuts to the long page's sections; focus goes to the heading so a screen reader follows. |
| `ResetPasswordPage.tsx` | 49 | Landing page of the emailed reset link (Supabase signs the user in with a recovery session). |
| `SafetyPage.tsx` | 63 | Public page: who moderates, how fast they answer, and who to call when something cannot wait. |
| `SearchPage.tsx` | 122 | One box over people, circles, events and teamups. Each area is its own request; one failing does not hide the rest. |
| `SignupPage.tsx` | 109 |  |
| `StudyPage.tsx` | 36 | From my own saved classes; nothing when there is no more class today (or it could not be read). |
| `TeamupPage.tsx` | 203 | A failed background refresh leaves the loaded page (and any open editor or chat) alone. |
| `TeamupsPage.tsx` | 106 | Rows loaded for these filters stay up when a refresh fails; rows of other filters are never shown as the answer to a failed request. |
| `ToolsPage.tsx` | 53 |  |

## `src/components`

| File | Lines | Note |
|---|---|---|
| `AccountData.tsx` | 60 | Download and delete: on the profile, and on the restricted screen, because a suspension does not take these rights away. |
| `AppealForm.tsx` | 44 | Shown on the "restricted" screen: ask a moderator to look again. |
| `AppealsQueue.tsx` | 75 | Moderation > Appeals: people asking for a suspension or ban to be reviewed. Oldest first. |
| `BoardCard.tsx` | 84 | A board post. Others contact the author through their profile (Connect); the author can close or reopen their own post. |
| `BoardEditor.tsx` | 71 | New board post. Contact happens through Connect, so there is no phone or email field. |
| `CharsLeft.tsx` | 7 | Shown only in the last 100 characters of a limit, so the box stays clean the rest of the time. |
| `ChatPhoto.tsx` | 122 | eslint-disable-next-line react-hooks/exhaustive-deps |
| `CircleCard.tsx` | 39 | Browse-list card. The whole card is one link to the circle; joining happens on the circle page (one clear place for the rules). |
| `CircleEditor.tsx` | 68 | Create a circle (no `circle`) or edit one (owner: all fields; moderator: everything except the topic). |
| `ClashNote.tsx` | 17 | A warning only: RSVP is unaffected, and it stays silent when the timetable cannot be read. |
| `ClearFilters.tsx` | 11 | Filters are remembered between visits, so say when one is on and offer one tap to drop them. |
| `ClubAnnouncements.tsx` | 71 | Short club notices for members (14 days). Owners and moderators of official clubs can post and pin. |
| `ClubNotices.tsx` | 36 | Dashboard card: the latest notices from the official clubs I am in. Hidden when there are none. |
| `ConfigError.tsx` | 13 | Shown instead of the app when a REAL production build is missing required configuration (see src/config/releaseCheck.ts). |
| `ConsentDialog.tsx` | 47 | Shown before the first-ever location share. Nothing is read until the person agrees. |
| `CountdownChip.tsx` | 12 |  |
| `DailyPrompt.tsx` | 50 | One light question a day. Answering adds that interest to your profile, which improves your suggestions. |
| `DayMark.tsx` | 9 |  |
| `DeviceDataSection.tsx` | 24 | Shows how much the app remembers on this device (drafts, filters, recent searches) and wipes it in one tap. |
| `DueCard.tsx` | 15 |  |
| `DueToday.tsx` | 13 | Dashboard card: renders nothing, and loads no tool words, when nothing is due. |
| `EarlierButton.tsx` | 21 | Loads the previous page and keeps the messages you were looking at where they are. |
| `ErrorBoundary.tsx` | 33 | Last-resort screen: an uncaught render error must never leave a blank page. |
| `EventCard.tsx` | 39 | Browse-list card; the whole card is one link to the event. |
| `EventCheckIn.tsx` | 93 | Check-in opens an hour before the start and closes an hour after the end (same window as the server). |
| `EventEditor.tsx` | 84 | Create an event (no `event`) or edit one: the host can change everything except the title and category. |
| `EventPoster.tsx` | 35 | The plain event address: never the check-in path. |
| `EventsSoon.tsx` | 40 | Dashboard card for events I am going to that start within 3 hours or are on now. In-app only, nothing is sent; hidden when empty. |
| `FeedAdmin.tsx` | 87 | Moderation > Feed: confessions are checked here before anyone sees them. Text only: no author is shown. |
| `FeedCards.tsx` | 129 | The library's "5h left" in the chosen language. |
| `FeedComposer.tsx` | 77 | One dialog for the three kinds of feed post. |
| `FeedbackInbox.tsx` | 52 | Moderation > Feedback: notes people sent from their profile. Newest first; "Done" closes one. |
| `FeedbackSection.tsx` | 44 | Profile > Send feedback. The screen the person came from is attached so a bug report says where it happened. |
| `ForYou.tsx` | 45 | Ranked suggestions with reasons. `max` caps how many are shown (Dashboard shows 3). |
| `FreeNow.tsx` | 73 | The answer is asked again this often, so someone who stops sharing drops off an open screen. |
| `Gate.tsx` | 28 | Set once someone has been signed in: after a log-out the next person starts at the dashboard, not on the last one's page. |
| `GoogleButton.tsx` | 36 | "Continue with Google" (hidden in demo mode, where there is no auth server). |
| `GroupChat.tsx` | 225 | Chat for the people in a circle, an event or an accepted team-up. Render it only for members. |
| `GroupsSwitch.tsx` | 20 | Circles, Team-ups, Events, Boards, Feed and Study share one tab: this switches between them. |
| `Highlight.tsx` | 18 | The text with the searched words marked. Plain text when nothing is being searched. |
| `InsightsPanel.tsx` | 82 | Bars for one metric. The numbers are also in the accessible name, so the chart is never the only way to read them. |
| `InviteButton.tsx` | 12 | Invite a classmate: shares the public sign-up address only. No tracking id, no reward, nothing recorded. |
| `JumpButton.tsx` | 24 | Floating "Jump to latest" button of a chat, with a count of the messages that arrived while you were scrolled up. |
| `LegalLink.tsx` | 17 | Terms or Privacy from inside a form. A new tab keeps what was typed; the Android app has no tabs (the link would |
| `MatchSheet.tsx` | 31 | Itemised "why this match?": every row is something both people can already see on each other's profile. No USN, email or phone. |
| `MeetupShare.tsx` | 57 | Composes a safety note for the student to send themselves. Nothing is stored or sent from here. |
| `MentorMatches.tsx` | 34 | Shown on Boards when one of my open mentor posts has a match on the same subject. Same branch and more senior people come first. |
| `MessageBubble.tsx` | 35 |  |
| `ModeratorCard.tsx` | 66 | KR3.1: a moderator should learn about a waiting report on opening the app, not only on opening the queue. |
| `NewTag.tsx` | 13 | "New" for something posted in the last `hours` hours; drops off by itself on a page left open. |
| `PersonCard.tsx` | 63 | Find-page card. Never shows USN, email or phone. |
| `ProfileNudge.tsx` | 27 | Dashboard card that points at the next missing profile detail. Gone when complete or dismissed (this device). |
| `QrCode.tsx` | 20 | QR code drawn as an inline SVG path on a white card with a 4-module quiet zone. Built on the device; nothing is sent anywhere. |
| `RelationActions.tsx` | 129 | Show the Unconnect option when connected (profile page). |
| `ReportPhotos.tsx` | 39 | The reported photos of one report, fetched only when the moderator asks to see them. |
| `ReportWait.tsx` | 17 | `m` is passed in by the moderator screens; without it (dashboard card) the chip is English. |
| `RequestAge.tsx` | 13 | "Waiting Nd for your answer" from one day on; re-checks every minute so a page left open stays true. |
| `SafetyActions.tsx` | 173 | Block + Report, available on every profile and card, behind one "More" button (each opens its own confirmation). |
| `SavedSearches.tsx` | 62 | Saved people searches: tap to re-run, x to delete. Synced across devices, max 10. |
| `SayHi.tsx` | 51 | "me:person" pairs already seen with messages in this page session. |
| `ShareCard.tsx` | 79 | Profile > Share my card: a picture of your profile with a QR code, made on this phone. Only the parts you switch on are drawn. |
| `ShareLink.tsx` | 36 | Share this page: the phone's share sheet, or copy the link. The link only opens for signed-in students of the campus. |
| `StudyRooms.tsx` | 185 | Ticks once a second so every phone shows the same countdown (derived from the room's start time). |
| `SuggestionCard.tsx` | 50 | A suggested person with the reasons, so "why am I seeing this?" is always answered. Never shows USN, email or phone. |
| `TagInput.tsx` | 56 | Free-text tag input with tappable suggestions. Tags are lower-cased and de-duplicated. |
| `TeamupCard.tsx` | 39 | Browse-list card; the whole card is one link to the post. |
| `TeamupEditor.tsx` | 82 | Create a post (no `post`) or edit one: the author can change the details and the number of places only. |
| `TimetablePanel.tsx` | 159 |  |
| `TrustSections.tsx` | 131 | Daily window with no pop-ups. Stored on this device only; unread counts and badges still update. |
| `VerificationQueue.tsx` | 118 | Moderation > Verify: students who asked a moderator to verify them. Oldest first; overdue ones are flagged. |
| `VerificationSection.tsx` | 202 | Profile > Verification. Nothing here blocks anything: unverified students simply show a red "!" next to their name. |
| `VerifyMark.tsx` | 37 |  |
| `VibeArchetype.tsx` | 22 | "The Night-Shift Builder": the quiz archetype for a person. Unknown or missing results render nothing. |
| `VibeQuiz.tsx` | 73 | 12 tap-to-answer questions that fill vibes and interests and give an archetype. Existing choices are kept first; the person can edit everyth |
| `WeeklyDigest.tsx` | 52 | "Your week": one in-app card per week with what is waiting or coming up. No email, no push; dismiss it and it stays away until next Monday. |

## `src/components/ui`

| File | Lines | Note |
|---|---|---|
| `Avatar.tsx` | 63 | The first character as a reader sees it: a whole emoji, or a letter with its vowel sign. |
| `Button.tsx` | 68 | iOS button styles: filled, tinted, plain, plus tinted destructive. |
| `Chip.tsx` | 94 | iOS segmented control. Options are mutually exclusive; the active segment is a raised white pill. |
| `Feedback.tsx` | 56 |  |
| `Field.tsx` | 52 |  |
| `Modal.tsx` | 89 | "sheet" slides up from the bottom on phones. |
| `Toggle.tsx` | 28 | iOS switch: 51 x 31 pt, green when on, white knob with a soft shadow. |

## `src/components/layout`

| File | Lines | Note |
|---|---|---|
| `AppShell.tsx` | 246 | tapping the tab you are already on goes back to the top, as phone apps do |
| `Logo.tsx` | 9 |  |
| `Page.tsx` | 55 |  |

## `src/components/map`

| File | Lines | Note |
|---|---|---|
| `CampusMap.tsx` | 300 | me = blue dot, friend (connected) = green, requested = orange, other = no dot. |
| `PersonSheet.tsx` | 152 | Reports the visible fraction of the sheet so map controls can sit above it. |
| `destroyMap.ts` | 8 | `map.remove()` leaves Leaflet's zoom-animation timer running; when it fires it reads the removed map pane and throws. |
| `sheet.ts` | 17 | Bottom-sheet detents as fractions of the visible map height. |

## `src/context`

| File | Lines | Note |
|---|---|---|
| `AuthContext.tsx` | 106 | null while unknown; true for a Google account that has not finished the onboarding form. |
| `PresenceContext.tsx` | 192 | When going live ends on its own (ms), or null. |
| `SocialContext.tsx` | 177 | Read at the moment the pop-up is shown, so a language change applies to the next one. |
| `ToastContext.tsx` | 83 | one timer per toast, so a finger or pointer resting on one can hold it (WCAG 2.2.1) |

## `src/hooks`

| File | Lines | Note |
|---|---|---|
| `useActivity.ts` | 18 | The device's activity log for this person, newest first, plus how many entries are newer than the last visit to the Activity page. |
| `useAsync.ts` | 50 | Runs `fn` on mount and whenever `deps` change; keeps the previous data while reloading. |
| `useDownload.ts` | 25 | Saves a file. The Android app's web view ignores downloads, so there the file goes to the share sheet (save, send, open in calendar). |
| `useEarlier.ts` | 43 | Older pages first, then the live page; a message present in both is shown once. |
| `useFeedEnabled.ts` | 8 | Null while unknown, so nothing flashes in and then disappears. |
| `useGroupUnread.ts` | 19 | Groups (circle, event, team-up chats) with messages I have not read. Refreshes every minute while the app is open. |
| `useKeepAwake.ts` | 25 | Holds a screen wake lock while `on`. The system drops it when the app is hidden, so it is asked for again on return. |
| `useLivePins.ts` | 51 | A full snapshot at least this often: it also picks up people who hid from me, blocked me or were sanctioned (deltas cannot say so without le |
| `useLiveQuery.ts` | 74 | Poll cadence: fast while the person is using the app, slow when idle, none while the tab is hidden. |
| `useMinuteTick.ts` | 27 | One timer for the whole app, however many cards show a countdown; it stops when none do. |
| `useModT.ts` | 9 | `const { m, v } = useModT()`: moderator words and server values in the chosen language. |
| `useOnline.ts` | 18 | True while the browser believes it has a connection. Re-renders on change. |
| `usePageTitle.ts` | 7 |  |
| `useSessionState.ts` | 34 |  |
| `useSignOut.ts` | 12 | Log out from a button: a failure (offline, server error) is shown instead of being lost. |
| `useSingleFlight.ts` | 12 | Wraps an action so a second tap while the first is still running does nothing (double posts, lost updates). |
| `useT.ts` | 10 | `const { t, lang, setLang } = useT()`; re-renders when the language changes or its words arrive. |
| `useToolData.ts` | 21 | One tool's saved value. The setter returns false when the device refused to store it (the value stays on screen). |
| `useToolT.ts` | 11 | `tt('key', { n: 3 })`: the student tools' own words, loaded only with them. |
| `useVerifiedOnly.ts` | 23 | When `on`, keeps only people with a verification level above 'none'. Unknown levels are hidden until answered. Never changes the data itself |

## `src/lib`

| File | Lines | Note |
|---|---|---|
| `activity.ts` | 75 | Device-local activity log: pop-ups, club notices and event reminders, kept so a missed or switched-off pop-up can still be found. Last 30, t |
| `authEvents.ts` | 3 | A sign-in that came back to the app from the browser and was refused. The login screen listens. |
| `badgeText.ts` | 46 | Translation key for a card badge written by phaseBadge / statusBadge. |
| `badges.ts` | 33 | For badges earned by count: how far along. |
| `boards.ts` | 85 | Early feedback only: the server applies the same limits and is the authority. `year` = the author's study year (mentor offers need year 3+). |
| `browserNotify.ts` | 26 | Optional device alerts while the app is open in a background tab. No server push: nothing leaves the device. |
| `calendar.ts` | 22 | Events whose times overlap another one. No end time counts as one hour, the same as the calendar export. |
| `career.ts` | 14 | Pay-to-apply and chat-app wording that real placement offices never use. Same pattern as private.career_scam in the database. |
| `chatSearch.ts` | 51 | The body of a photo sent without a caption. It is never shown, so it is never searched. |
| `chatUnread.ts` | 20 | Where the "New messages" line goes: the oldest message from the other person that I had not read when I opened the chat. |
| `circleGoal.ts` | 6 | KR2.4: a circle of five. How many more connections reach it, or null once there (or before the first one, when the empty state already guide |
| `circles.ts` | 53 | Early feedback only: the server applies the same limits and is the authority. Returns an error message or null. |
| `completeness.ts` | 21 | What a profile still lacks, in the order we suggest doing it. Pure so the rules are testable. |
| `connectionList.ts` | 23 | The dashboard list: people with unread messages first (order otherwise unchanged), filtered by name once the list is long. |
| `dailyPrompt.ts` | 18 | Same question for everyone on the same calendar day (local time). |
| `dayLabel.ts` | 14 | Day heading for a chat message, or null when it is on the same local day as the one before it. |
| `deviceData.ts` | 24 | Activity traces this app keeps on the device (not settings, and not safety rate limits). Listed so people can see and wipe them. |
| `digest.ts` | 60 | ISO-8601 week key ("2026-W46"): the digest shows once per week until dismissed. Weeks start on Monday. |
| `docTitle.ts` | 24 | The browser tab title: "(3) Events · VYBES LYNK". The page sets its name, the shell sets how much is waiting. |
| `errorReport.ts` | 98 |  |
| `errors.ts` | 129 | Turns anything thrown (ApiError, Supabase error, fetch failure) into an ApiError. |
| `eventWeek.ts` | 17 | True when an event starts (or is already running) within the next 7 days. |
| `events.ts` | 112 | <input type="datetime-local"> uses local wall-clock text with no zone: convert both ways. |
| `feed.ts` | 34 | White text must stay readable: every gradient is dark enough for 4.5:1. |
| `filters.ts` | 80 | Make any stored/untrusted object a valid PeopleFilters (unknown keys dropped, bad values reset). |
| `followTabs.ts` | 17 | A setting changed in another tab or window of the app applies here too, without a reload. |
| `freeNow.ts` | 23 | Less than this left is not enough to meet. |
| `geo.ts` | 51 | ~10 m at campus latitudes. Mirrors round(x, 4) in the SQL. |
| `i18n.hi.ts` | 86 |  |
| `i18n.kn.ts` | 86 |  |
| `i18n.ts` | 132 |  |
| `i18nMod.ts` | 249 |  |
| `i18nTools.ts` | 479 | Words of the student tools as [EN, HI, KN], kept out of i18n.ts so the first download does not grow. |
| `ics.ts` | 57 | RFC 5545 lines are folded at 75 octets of UTF-8, between characters: Kannada, Hindi and emoji are several bytes each. |
| `image.ts` | 50 | A photo problem the student can act on, in their language. |
| `invite.ts` | 6 | The address people scan or share: the sign-up page of this deployment. No tracking parameters. |
| `keepKeyboard.ts` | 5 | For a Send button beside a message box: tapping it must not take focus, or the phone's keyboard closes after every message. |
| `linkify.tsx` | 44 | A sentence's punctuation is not part of the address; a closing bracket is only when the address opened it. |
| `match.ts` | 96 | function replacements keep user text containing "$&" literal |
| `meetup.ts` | 56 |  |
| `motion.tsx` | 57 | Motion tokens (spec). Only transform + opacity are animated. |
| `motionFeatures.ts` | 3 |  |
| `motionPref.ts` | 21 | In-app "Reduce motion" override. Off means follow the device setting (prefers-reduced-motion); on forces calm motion everywhere. |
| `native.ts` | 24 | True inside the Android / iOS app (Capacitor shell), false in a normal browser. |
| `nativeInit.ts` | 29 | One-time setup inside the mobile app: status bar, splash, Android back button, and the Google sign-in return link. No-op in a browser. |
| `nativeShare.ts` | 46 | The phone's share sheet inside the Android app, whose web view has neither `navigator.share` nor file downloads. |
| `newConnection.ts` | 21 | True for a connection made in the last 48 hours (by `updated_at`, the accept time); false for older, future or unreadable times. |
| `overlays.ts` | 10 | Closes whatever lies on top (dialog, menu, map card), the way Escape does. False when nothing is open. |
| `pinStore.ts` | 36 | Client copy of the map: applies snapshots and deltas from `active_pins`. Pure, so it can be unit-tested. |
| `push.ts` | 64 | A notification may only open a screen of this app. "//host" and "/\\host" both leave it, so they are refused. |
| `qr.ts` | 11 | QR modules (true = dark) for a text, medium error correction. Built on the device. |
| `reactions.ts` | 20 | Reactions on one message, in the fixed order, with my own marked. |
| `recent.ts` | 26 | Device-local "recent searches" for Find. Names only (a USN is never stored), newest first, at most 5, per signed-in user. |
| `reportWait.ts` | 31 | KR3.1: a first response is expected within 24 h. |
| `requestAge.ts` | 17 | Whole days a request has waited for an answer. Pass `updated_at`: sending again after a decline reuses the row and only moves updated_at. |
| `requestMachine.ts` | 109 |  |
| `returnTo.ts` | 7 | Where to go after logging in: the page a signed-out visitor asked for, and only ever a path inside the app. |
| `revealFocused.ts` | 10 | Inside the app the web view shrinks when the keyboard opens and can leave the box being typed in half under it. |
| `route.ts` | 10 | The last screen the person was on before the current one (tab switches included), so "Send feedback" can say where it happened. |
| `sayHi.ts` | 15 | Who I connected with in the last week, newest first, as the other person's id. Only these are worth a "say hi" check. |
| `scrollMemory.ts` | 19 | Where each history entry was scrolled to, so Back returns you to the same spot. In memory only. |
| `sessionState.ts` | 40 | Per-tab state that survives navigating away and back (drafts, Find filters). Cleared when the tab closes or the person logs out. |
| `share.ts` | 18 | System share sheet, else (absent or refused) the clipboard. Closing the sheet is not a failure. |
| `shareCard.ts` | 93 | Link a scanner opens: the person's profile (needs a college login, and follows their privacy settings). |
| `shell.ts` | 11 | Small native helpers of the Android app (android/app/src/main/java/com/vybeslynk/app/ShellPlugin.java). Absent on |
| `shortcuts.ts` | 7 | "/" opens search, unless the person is typing, holding a modifier, or a dialog is open. |
| `staleChunk.ts` | 17 | After a deploy, a tab opened earlier asks for page files that no longer exist. One reload fetches the new app. |
| `startsIn.ts` | 10 | The dashboard card's countdown wording, for event cards and pages: only for something starting within two days. |
| `studyTimer.ts` | 20 | Shared study timer. Nothing is stored per tick: every phone works the phase out from the room's start time, so everyone sees the same thing. |
| `teamups.ts` | 59 | Early feedback only: the server applies the same limits and is the authority. |
| `text.ts` | 35 |  |
| `textSize.ts` | 25 | Device-local text size. Every size in the app is in rem, so scaling the root size scales the whole interface. |
| `theme.ts` | 47 | Inside the app, the clock and battery icons and the strip behind them follow the theme chosen here, not the phone's. |
| `throttle.ts` | 61 | Leading + trailing throttle: runs at once, then at most once per `ms`. Unlike a trailing debounce it cannot starve under a steady stream of  |
| `timetable.ts` | 65 | Free-time windows are looked for Mon-Sat, 08:00-19:00, 30 minutes or longer (same as the SQL). |
| `toastTime.ts` | 7 | How long a toast stays: reading time for its text (about 15 characters a second) on top of a floor; errors stay longer. |
| `trust.ts` | 111 | Facts the profile already shows, nothing more: when they joined and whether the profile is filled in. |
| `types.ts` | 457 | null when the person hides their age. |
| `validation.ts` | 88 |  |
| `validationText.ts` | 31 | The validators in lib write English; this finds the same sentence in the chosen language. Unknown text passes through. |
| `venueUrl.ts` | 7 | Maps search link for a venue, biased to the campus so "Seminar Hall" finds the right one. |
| `verifyCache.ts` | 42 | Batches "who is verified?" lookups made in the same tick into one request and keeps answers for a few minutes. |
| `vibeQuiz.ts` | 107 | Twelve quick tap questions. Each answer adds vibes and interests; nothing else is read or stored. |
| `within.ts` | 7 | Rejects when `work` has not settled in `ms`, so a stalled network cannot hold up what must happen next. |
| `zones.ts` | 31 |  |

## `src/lib/api`

| File | Lines | Note |
|---|---|---|
| `demoApi.ts` | 1484 |  |
| `demoBoards.ts` | 256 |  |
| `demoCircles.ts` | 286 |  |
| `demoEvents.ts` | 437 |  |
| `demoFeed.ts` | 217 | The campus feed in demo mode: same rules as the SQL (see supabase/migrations/20261205000000_campus_feed.sql). State lives in localStorage so |
| `demoLogin.ts` | 4 | The sample sign-in shown on the demo login screen. Kept apart so that screen never pulls the demo backend into a real build. |
| `demoMatch.ts` | 69 |  |
| `demoMonitor.ts` | 59 | Error monitoring and insights in demo mode (rules mirror supabase/migrations/20261209000000_monitoring.sql). No user id is ever stored. |
| `demoStudy.ts` | 129 | Study rooms and timetables in demo mode (rules mirror supabase/migrations/20261206000000_study_timetable_mentor.sql). localStorage so two ta |
| `demoTeamups.ts` | 294 |  |
| `demoTrust.ts` | 51 |  |
| `e2eFaults.ts` | 17 |  |
| `inPages.ts` | 14 | The database returns at most `cap` rows per call; a longer list ("Show more") is read in several calls. |
| `index.ts` | 19 | Plain comparisons only: the bundler must be able to work out isDemo at build time, or the demo backend (seeded students |
| `supabaseApi.ts` | 723 | When this device last opened Google sign-in from the app; the return link is accepted only for a while after. |
| `types.ts` | 350 | Starts the Google OAuth redirect (supabase mode only). |
