# Push notifications (phone app)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How is push set up and tested?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

What exists: the database queues a notification for a new 1:1 message or connection request (never the message text), the app registers
the phone's token after login, and the `push` Edge Function sends the queue through Firebase Cloud Messaging (FCM).
What you must do once (about 30 minutes). Nothing here is verified until you deploy it.

## 1. Firebase (free)
1. console.firebase.google.com > Add project > Add Android app, package name `com.vybeslynk.app`.
2. Download `google-services.json` and put it in `android/app/`. (Do not commit it publicly.)
3. Project settings > Service accounts > Generate new private key. Keep that JSON private.

## 2. Turn it on in the app
Add `VITE_PUSH_ENABLED=true` to `deploy.env`, then `npm run app:android` and Run again. Without the line, nothing registers (so no crash if Firebase is not set up).
Android 13+ asks the student for permission the first time.

## 3. Deploy the sender
```bash
npx supabase login && npx supabase link --project-ref xqsuwixrvujqpkrmuofq
npx supabase secrets set PUSH_SECRET=$(openssl rand -hex 24) FCM_SERVICE_ACCOUNT="$(cat ~/Downloads/<the-service-account>.json)"
npx supabase functions deploy push --no-verify-jwt
```
Then Dashboard > Integrations > Cron: every minute, HTTP POST to `https://xqsuwixrvujqpkrmuofq.supabase.co/functions/v1/push` with header `x-push-secret: <the PUSH_SECRET you set>`.

## 4. Apply the migration
`20261125000000_group_chat_safety.sql` (SQL editor). It adds the outbox, triggers and the worker functions (callable only with the service role).

## iPhone
FCM needs an FCM token, but Capacitor gives an Apple token by default. Follow Capacitor's "Push Notifications > iOS > Firebase" steps (add the
Firebase Messaging pod and the AppDelegate lines), upload your Apple APNs key in Firebase, and the same function works. Needs an Apple Developer account.

## Privacy
Only the sender's name and "Sent you a message" / "Wants to connect with you" are sent. Tokens are removed when FCM reports them dead, after 90 days unused, and on account deletion; they are included in the data export.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
