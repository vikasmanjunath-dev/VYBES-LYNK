# Front-end guide

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Folder map, patterns, styling\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## 1. Stack
React 19, Vite, TypeScript (strict), Tailwind 3 with CSS-variable tokens (`src/index.css`, `tailwind.config.js`), React Router 6, framer-motion, Leaflet, lucide-react icons, supabase-js, Capacitor 8, Vitest, Playwright, axe.

## 2. Folder map
```
src/pages        route screens
src/components   feature UI; ui/ primitives; layout/; map/
src/context      Auth, Social, Presence, Toast
src/hooks        useLiveQuery, useAsync, useLivePins, useGroupUnread, useVerifiedOnly
src/lib          pure logic + tests; api/ implementations
src/config       campus, options, release guard, zones
src/demo         seeded students
```
Generated module list: `docs/reference/CODE_MAP.md`.

## 3. Patterns
- **Data fetching:** `useLiveQuery(() => api.x.y(), deps, { poll })` returns `{ data, loading, error, reload }`; polls adapt (active vs idle) and pause while hidden.
- **Mutations:** call `api`, catch, show `toast({ title: friendlyMessage(e), tone: 'error' })`, then reload.
- **Modals:** `Modal` from `components/ui` (focus trap, Esc, focus return). Give `data-autofocus` to the first field. Use `variant="sheet"` for bottom sheets.
- **Forms:** `TextField`, `TextAreaField`, `SelectField` (label, hint, error); `Segmented` for small option sets; `ToggleChip`.
- **Gating:** `Gate need="in|out"` in `App.tsx`; `useVerifiedOnly` for features that need verification.
- **Text:** all user text passes `cleanText`/`tidyMultiline` on the client and the server.
- **Dates:** `en-IN`; ISO strings from the server.

### Resilience and navigation helpers
- `useAsync` retries once (after 1.5 s) when the failure is `network`, and reloads itself on the browser `online` event while in an error state. Other errors fail immediately.
- `useOnline()` and `OfflineBanner` (AppShell): a polite status bar while offline; the text is translated (`net.offline`).
- `RouteTransition` scrolls `#main` to the top on pushes (not on back), and a hidden `role=status` element announces the page `h1` to screen readers (`data-testid=route-announcer`).
- `useSessionState(key, initial, valid, isEmpty)` (backed by `lib/sessionState.ts`, sessionStorage under `vl-ss:`): chat and group-chat drafts and Find filters survive leaving a screen and coming back; empty values are deleted; `signOut` calls `clearSession()`.
- `lib/activity.ts` + `hooks/useActivity.ts`: device-local per-person activity log (max 30) written from `SocialContext` at the request/accept/message sites; `/activity` page; key prefix `vl-activity` is a clearable trace in `deviceData.ts`.
- `lib/recent.ts`: device-local, per-user recent Find searches (max 5, names only, never a USN, clearable).

## 4. Styling
- Tokens: colour variables (light/dark), type scale `text-largetitle ... text-caption`, radii `rounded-control/button/card/sheet`, elevation `shadow-card/floating/sheet`.
- Use `hit44` for any small control; keep touch targets at least 44 px.
- Text colours: `text-ink`, `text-muted`; on `--fill` backgrounds use `text-ink/80` (muted fails contrast there).
- Never rely on colour alone to convey state.
- Motion: framer-motion with reduced-motion fallbacks (`lib/motion.tsx`); Button uses an explicit opacity animation (do not use `whileTap` opacity).

## 5. Adding a screen
1. Create `src/pages/XPage.tsx`, lazy import it in `App.tsx`, add the route inside the shell group.
2. If it belongs in the Circles switch, add an option in `GroupsSwitch.tsx` and check 360 px width.
3. Add `<main id="main">` landmark and an `h1`.
4. Add unit tests for logic, an e2e spec with axe in light and dark.
5. Update `docs/reference` with `npm run docs:gen`.

## 6. Environment access
Only `import.meta.env.VITE_*` through `src/config/*`; never read env directly in components. Release guard (`releaseCheck.ts`) blocks a production build with placeholders.

## 7. Error handling
`ErrorBoundary` wraps the app; `errorReport.ts` scrubs and reports; user-facing errors use the sentences from `errors.ts`.

## 8. Internationalisation readiness
`src/lib/i18n.ts` holds English, Hindi and Kannada dictionaries for the main screens; use `const { t } = useT()` and `t('key')`. Add the key to `EN` (`i18n.ts`) first, then to `i18n.hi.ts` and `i18n.kn.ts` (loaded only when chosen); (type-checked; a unit test rejects empty strings). Everything else is still inline English: extract more strings gradually and have a native speaker review translations before launch.

## Small additions
- Story, poll-question and feedback drafts are kept for the tab; confessions never are.
- `/` opens search; tapping the compact page title scrolls to the top.
- Events, Circles, Team-ups and Boards remember their search and filters for the tab (cleared on log out).
- The browser tab title counts waiting requests and unread messages.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
