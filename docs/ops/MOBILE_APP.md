# VYBES LYNK as a real Android / iOS app

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How is the Android app built and shipped?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

The app is the same React code in a native shell (Capacitor): every feature, the same Supabase backend, one codebase. Updating the website does not update installed apps; ship a new build for that (or keep UI changes small and rebuild monthly).

## Accounts you need
- Android: Google Play Console, one-time US$25. Build tool: Android Studio (free).
- iOS: Apple Developer Program, US$99 per year, and a Mac with Xcode.

## One-time setup (on your Mac, in the project folder)
```bash
npm install
npx cap add android          # creates the android/ folder (add ios the same way on a Mac with Xcode)
npm run app:assets           # icons + splash from resources/icon.png and splash.png
npm run app:android          # builds the web code, syncs, patches permissions + sign-in link, opens Android Studio
```
In Android Studio press Run (phone plugged in with USB debugging, or an emulator). For iOS: `npx cap add ios`, then `npm run app:ios`.
Build the web code with your real values first: `set -a; source deploy.env; set +a` (so `VITE_*` are present), then `npm run app:sync`.

## Supabase: allow the app's sign-in return link
Dashboard > Authentication > URL Configuration > Redirect URLs: add `com.vybeslynk.app://auth-callback`.
(Google sign-in opens the system browser and returns to this link. Google blocks sign-in inside in-app web views.)

## Release
- Android: Android Studio > Build > Generate Signed App Bundle (.aab), keep the keystore and its password safe (losing it means you cannot update the app). Upload to Play Console > Internal testing first, then production. Needs a privacy-policy URL (https://vybes-lynk.vercel.app/privacy), the Data safety form (location, photos, email, USN), and a content rating.
- iOS: Xcode > Product > Archive > Distribute (TestFlight first). Apple requires an in-app account deletion option (already in Profile) and the privacy labels.

## What works the same, what differs
- Same: all screens, chat, map, boards, circles, events, verification, moderation.
- Differs: Google sign-in uses the system browser; e-mail links (confirm / reset) open the website, then the person returns to the app.
- Not included yet: push notifications while the app is closed (needs Firebase Cloud Messaging / APNs keys and a server job). The Inbox and in-app alerts work while the app is open.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
