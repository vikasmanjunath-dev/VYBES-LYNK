# Glossary

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Terms\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

| Term | Meaning |
|---|---|
| USN | University Seat Number, the student's registration number |
| Roster | Registrar's list of valid USNs (optionally with college e-mail) used for verification |
| Verification level | none, listed, email, moderator (see PRD 01) |
| Vibe | One of the fixed mood tags on a profile (for example Chill, Creative) |
| Archetype | Top vibe result of the vibe quiz |
| Connection | Accepted two-way relationship between students |
| Circle | Small interest group with optional meet-up and group chat |
| Team-up | "Looking for N people" post for study or project |
| Study room | Short-lived room with a shared focus/break timer |
| Board | Expiring post (lost/found, rides, notes, mentoring, career) |
| Feed | Stories, confessions and polls |
| Confession | Anonymous, pre-moderated text post |
| Ghost mode | Hide my location from everyone |
| Live | Sharing my position on the map for a limited time |
| Busy areas | Counts of people per named campus area, computed on device |
| RPC | Postgres function called through Supabase (`supabase.rpc`) |
| Definer | `SECURITY DEFINER` function that runs with owner rights and checks permissions itself |
| RLS | Row Level Security |
| Demo mode | In-browser fake backend (`demoApi`) used when no Supabase keys are set |
| Signal | Realtime "something changed" row with no content |
| Purge queue | List of storage files to delete after account/content removal |
| Admin | Moderator listed in `private.admins` |
| Sanction | Warn, suspend or ban applied by a moderator |
| Restricted user | Account under suspend/ban; limited to safety actions |
| Throttle | Per-user rate limit (`private.circle_throttle`) |
| Campus box | Rectangle where location updates are accepted |
| PWA | Progressive Web App (installable web app) |
| Capacitor | Wrapper that packages the web app as an Android/iOS app |
| `[Counsel]` | Marks a legal decision needing a lawyer |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
