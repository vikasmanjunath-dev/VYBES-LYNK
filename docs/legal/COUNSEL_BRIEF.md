# Brief for counsel (everything the software cannot decide)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, counsel   Answers: What should counsel review?\
Classification: confidential\
Source of truth: the data handling in the code, pending counsel advice; not legal advice; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

The Privacy Policy and Terms in the app are a **lawyer-ready draft**. Items below are marked `[Counsel]` in the text. Nothing here is legal advice.

1. **Roles.** Confirm who the data fiduciary is (the college, a society, an individual) and whether any processor agreements are needed (Supabase, Vercel, tile provider).
2. **Lawful basis and consent.** Sign-up consent (checkbox), separate optional location consent, and legitimate-use handling of safety data (ban fingerprint, report evidence).
3. **Retention periods.** Proposed: report evidence 12 months after deletion of a sanctioned account; ban fingerprint while the ban stands; chat retention (built, default 365 days PROPOSED in `chat_retention_days`; counsel to confirm the period or choose none); provider logs (to be filled in from provider settings).
4. **Children.** The service self-declares 18+. Decide between stronger 18+ gating and verifiable parental consent for 16-17 (`docs/legal/MINORS_DECISION.md`). Nothing is implemented beyond the 18+ declaration until you decide.
5. **Cross-border transfers.** Providers may process outside India; confirm the position and any notified restrictions; fill in the region.
6. **Rights and timelines.** Response period for grievances, nominee process, how to evidence identity before honouring a request.
7. **Breach process.** Notification steps to the Data Protection Board and to users (runbook has a technical incident template, not the legal text).
8. **Terms.** Content licence, limitation of liability, governing law and jurisdiction, college involvement.
9. **Safety vs. privacy.** Whether retaining the minimal evidence after deletion is acceptable, and for how long.
10. **Sign-off.** When satisfied, set `VITE_LEGAL_REVIEWED=true` to drop the banner.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
