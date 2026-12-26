# Decision needed: students under 18 (P-04)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, counsel   Answers: May people under 18 use the app?\
Classification: confidential\
Source of truth: the data handling in the code, pending counsel advice; not legal advice; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Status: OPEN. Nothing below is implemented. The app currently allows 18+ only (self-declared age >= 18, enforced in the sign-up trigger).**
This is a decision for you and counsel, not a code task. Referenced from the Privacy Policy text (`LegalPage`) and `COUNSEL_BRIEF.md` item 4.

## Why it matters here
Undergraduate first-years can be 17 at admission. The app, as built, **turns those students away** at sign-up (age < 18). If any are admitted anyway (wrong age, or you later decide to allow 17), the service would be handling a child's data: location sharing, a public-ish profile and chat between strangers.

Counsel to confirm, but as we understand India's Digital Personal Data Protection Act, 2023: a "child" is a person under 18; a data fiduciary needs **verifiable consent of a parent or guardian** before processing a child's personal data; it must not carry out **tracking or behavioural monitoring** of children or **targeted advertising** directed at them. Live location is the feature closest to "tracking". The Act's rules, which set how verifiable consent works and any exemptions, should be read for the current position. [Counsel: confirm all of this and the current rules.]

## Options
| | A. Stay 18+ (current) | B. 18+ with stronger gating | C. Allow 17 with parental consent | D. Allow 17 with a restricted "minor mode" |
|---|---|---|---|---|
| What it means | Self-declared age, roster-checked USN | Add a check against the college's own record of date of birth / admission, or a signed declaration, before activation | Verifiable parental consent flow before the account is active | 17-year-olds can join but with no live location, no chat, no discoverability by non-connections |
| Students excluded | all under 18 | all under 18, but fewer false 18+ | none | none |
| Build effort | none | small to medium (needs a trustworthy data source from the college) | large: consent capture, verification of the parent, records, withdrawal, re-consent at 18 | medium to large: a mode that changes presence, search, chat and map RLS paths, plus tests |
| Legal risk | residual: a minor lies about age | lower | depends on the verification method being accepted as "verifiable" | lower for location / tracking, but consent is still required for the data that remains |
| Product impact | 17-year-old first-years cannot use the app until they turn 18 | same, with fewer false positives | full product for all | reduced product for 17-year-olds |

## Recommendation (ours, for your judgement)
Keep **A** for launch and add **B** if the college can supply a reliable record (it also helps USN verification). Treat **C or D** as a separate, counsel-led project; do not ship a half version of either. If you choose C or D, tell us and we will write the design with migrations, tests and copy.

## What you need to decide / provide
1. A, B, C or D.
2. If B: what record the college can provide (date of birth? admission list with age?) and who owns it.
3. Counsel's reading of the DPDP position above, and of any exemption for educational institutions.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
