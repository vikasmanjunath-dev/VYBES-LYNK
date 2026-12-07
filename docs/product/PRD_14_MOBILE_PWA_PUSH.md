# PRD 14: Mobile app, PWA and push notifications

**Docs:** `docs/ops/MOBILE_APP.md`, `docs/ops/PUSH.md`, `docs/testing/ANDROID_MIDRANGE.md` | **Code:** `src/lib/native*.ts`, `push.ts`, `capacitor.config.ts`, `android/`

## 1. Summary
One codebase ships as an installable PWA and an Android app (Capacitor 8). Push uses Firebase Cloud Messaging through an Edge Function; the in-app experience works without push.

## 2. Requirements

| ID | Requirement |
|---|---|
| MOB-1 | PWA: manifest, icons, installable on Android and iOS Safari; service worker caches the shell; HTTPS required (geolocation, install). |
| MOB-2 | Android shell: appId `com.vybeslynk.app`; native status bar, safe areas, back button handling, deep link `com.vybeslynk.app://auth-callback` for Google sign-in. |
| MOB-3 | Push: device token registered per user (`device_tokens`), group and message pushes sent by the `push` Edge Function; users can mute groups; quiet hours mute in-app pop-ups. |
| MOB-4 | Notifications carry no message content in the signal channel; push text is generic ("New message"). |
| MOB-5 | Offline: app shows cached shell and a clear "offline" state; no data loss on send (retry). |
| MOB-6 | Performance: initial JS under 250 KB gzipped, mid-range Android profile run documented, images lazy and compressed. |
| MOB-7 | Capacitor config can load the live site or bundled assets (`app:sync`); CSP generated for the shell. |
| MOB-8 | Release checklist: keystore, Play Console listing, privacy form, data safety answers (see `MOBILE_APP.md`). |

## 3. Owner setup (not yet done)
Supabase redirect URL, Google provider, Firebase project and `google-services.json`, Edge Function secrets, Play Console account.

## 4. Acceptance criteria
1. Installed PWA opens the dashboard at 360 px without overflow.
2. A group message creates a push for unmuted members only.
3. Back button on Android closes sheets/dialogs before leaving the page.
4. Lighthouse PWA and size budget checks pass in CI.

## 5. Unverified
Real phones, the push Edge Function and Realtime against the real Supabase project have not been exercised in this environment; `docs/STAGING.md` covers the first real run.
