# Permissions and store sheet
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: owner, reviewer   Answers: What does the app ask the phone for, and what would a store listing declare?\
Classification: internal\
Source of truth: `android/app/src/main/AndroidManifest.xml`, `vercel.json`, [DATA_MAP](../legal/DATA_MAP.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

**Not legal advice.** No store listing has been submitted.

| Permission | When asked | Why, in the student's words | If refused |
|---|---|---|---|
| Internet | install | to load the campus | app cannot work |
| Precise and approximate location | when sharing is turned on | to show you on the campus map | map works, you are not shown |
| Notifications (when push is set up) | when push registers | messages and requests while the app is closed | no notifications |
| Photos (system picker) | when choosing a picture | profile, chat, board or ID photo | no photo sent |

The notification permission is added by the push library; NOT VERIFIED in a built package. The web app's security headers allow location for this site and block camera and microphone access.

```mermaid
flowchart TD
  t[Turn on sharing] --> c{App consent}
  c -- not now --> n[Nothing is shared]
  c -- yes --> os{Phone permission}
  os -- deny --> n
  os -- allow --> s[Shared until ghost, stop or expiry]
```
Two separate yeses are needed before anything is shared.

## Data a store form would ask about
| Data | Collected | Purpose | Deletable |
|---|---|---|---|
| Name, email, student number (stored in clear for the account owner and as a hash for matching) | yes | account and verification | yes |
| Location, last position only | when shared | map | yes |
| Messages and photos | yes | chat | yes |
| ID photo | optional | verification; removed after a decision | yes |
| Push token | when push is set up | notifications | yes |
| Error reports without user id | yes | fixing crashes | expire |

## Still needed for a listing
`[UNKNOWN: listing name, description, screenshots, support email, privacy policy address -> owner]`

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
