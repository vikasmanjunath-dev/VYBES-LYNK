# Data Protection Impact Assessment - DRAFT for counsel (Doc-01)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, counsel   Answers: What privacy impact does the app have?\
Classification: confidential\
Source of truth: the data handling in the code, pending counsel advice; not legal advice; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Not legal advice and not a finished assessment.** It organises what the software does so counsel and the college can assess it. The DPDP Act, 2023 does not require a DPIA for every fiduciary (it does for "significant data fiduciaries"); whether VYBES LYNK is one is counsel's call. Done anyway because the product handles location of young adults. Facts are from the code and `DATA_MAP.md`; judgements are marked [COUNSEL].

## 1. Purpose and parties
Campus social discovery for one college. Data fiduciary: [OWNER: legal entity]. Processors: Supabase (database, auth, storage), Vercel (static files), tile provider (map images, IP address seen), e-mail sender for sign-up. Contracts and region: `DATA_REGION.md`.

## 2. Data and where it goes
See `DATA_MAP.md` (field by field). Highest-risk: **live location** (shown to others only with the person's opt-in, rounded to 4 dp to connections / 3 dp to others, coordinates cleared on stop or after the heartbeat lapses, plausibility check), **chat messages** (retention proposed 365 days, `chat_retention_days`), **USN** (stored as keyed hash for ban lists; plain only where the person chose to share), **photos** (public-by-URL bucket), **reports** (evidence kept 365 days proposed).

## 3. Risks and what the software already does
| Risk | Built control | Residual / open |
|---|---|---|
| Stalking by location | location off by default; opt-in; visibility choices (connections only, which is the default for new accounts, or everyone) and Ghost mode; blocks hide both ways; coarse grid for strangers; ≤60 s lag after a change; fake-jump check | default visibility [OWNER]; precise location to connections is intended behaviour [COUNSEL] |
| Scraping the directory | auth only, search budget and offset cap, export rate limit | many accounts can still add up (`SECURITY_ACCEPTED_RISKS.md`) |
| Minors | 18+ by self-declared age | not verified; `MINORS_DECISION.md` |
| Harassment | blocks, report categories, sanctions, moderation queue | people-powered response is an owner commitment (`MODERATION.md`) |
| Excess retention | presence coordinates cleared, expiry jobs, deletion queue for photos, export and delete in app | chat retention period to decide; backups outlive deletion for the plan's backup window [COUNSEL: disclose] |
| Breach | RLS everywhere, no direct writes, hashed fingerprints, log scrubbing | `INCIDENT_RESPONSE.md`; hosted controls NOT VERIFIED |
| Cross-border | single chosen region | `DATA_REGION.md` |

## 4. Rights and consent
In-app: access / export, correction (profile edit), erasure (delete account), withdraw location (turn off). Grievance contact: [OWNER]. Consent text and notice wording: `LegalPage`, draft, [COUNSEL] to approve; verify it matches the behaviour above before launch.

## 5. Conclusion
[COUNSEL / OWNER: accept, mitigate further, or do not launch until X.]

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
