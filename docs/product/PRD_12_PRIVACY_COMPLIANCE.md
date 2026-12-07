# PRD 12: Privacy, legal and compliance

**Routes:** `/privacy` `/terms` | **Docs:** `docs/legal/*` | **Migrations:** g1-g3, retention, export

## 1. Summary
Privacy requirements are product features: consent screens, data export, deletion, retention, data map and a counsel-ready pack. Legal pages stay marked "pending counsel review" until `VITE_LEGAL_REVIEWED=true`.

## 2. Requirements

| ID | Requirement |
|---|---|
| PRV-1 | Terms and Privacy Policy pages are public, generated from configuration (operator name, data region, contact, grievance officer). A production build fails if these are placeholders. |
| PRV-2 | Location consent recorded server-side with timestamp; revocable by going off or Ghost. |
| PRV-3 | `export_my_data()` JSON of the caller's own data (profile, privacy settings, interests, connections, own messages, own reports, consent, plus extras), rate limited. |
| PRV-4 | `delete_my_account()` cascades all tables; storage purge for files. |
| PRV-5 | Retention jobs (`prune_expired`, `prune_feed`, `prune_study`, `prune_monitor`, `purge-storage`) run on schedule; periods in `docs/engineering/DATA_RETENTION.md`. |
| PRV-6 | Data map (`docs/legal/DATA_MAP.md`), DPIA draft, minors decision, data region note, counsel brief. |
| PRV-7 | Third-party notices generated and checked in CI (`THIRD_PARTY_NOTICES.md`); `LICENSE` is a placeholder until the owner picks one. |
| PRV-8 | Client crash reporting is scrubbed (no personal data, paths reduced to basenames) and goes to the app's own `report_client_error` RPC; optional external URL. |
| PRV-9 | Contact details shared only to accepted connections and only fields switched on. |
| PRV-10 | No tracking pixels, ad SDKs or cross-site identifiers; QR codes carry no tracking id. |

## 3. Legal items marked `[Counsel]`
Naming the other student in meet-up notes; mutual-connection visibility; ID-photo processing and retention; confession author look-up; error logging; chat retention period; ride-sharing wording; data region; minors (18+ policy); grievance officer designation.

## 4. Acceptance criteria
1. Production build refuses placeholder legal identity.
2. Export JSON contains no other person's private data.
3. After deletion, SQL checks show zero rows for the user in every table.
4. Retention jobs remove aged rows in tests.

## 5. Metrics
Export and delete requests per month, time to fulfil (target immediate), open `[Counsel]` items.
