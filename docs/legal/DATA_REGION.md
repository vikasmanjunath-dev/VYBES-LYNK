# Where the data lives, and cross-border transfer wording (B-04)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, counsel   Answers: Where is data stored?\
Classification: confidential\
Source of truth: the data handling in the code, pending counsel advice; not legal advice; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Status: DRAFT for the owner and counsel. No region has been chosen in this repository; `VITE_DATA_REGION` is a required release setting.**

## What Supabase offers
Supabase's own regions page lists a **South Asia (Mumbai) `ap-south-1`** region, among others (e.g. Singapore `ap-southeast-1`, Frankfurt, Tokyo, Sydney), and says the Postgres database, Auth service and Storage objects stay in the region chosen for the project (<https://supabase.com/docs/guides/platform/regions>, <https://supabase.com/regions>; checked 2026-11-10). Re-check before you create the project; the list changes.

## Options
| Option | For | Against |
|---|---|---|
| **Mumbai `ap-south-1`** (recommended starting point) | data of Indian students stays in India; lowest latency for a Bengaluru campus (map polling is latency-sensitive); simplest transfer story | confirm that the plan you pay for includes it and that backups / PITR also stay in region |
| Singapore `ap-southeast-1` | mature region | cross-border transfer; slightly higher latency |
| EU / US | none for this product | transfer, latency |

Not everything is "in region": the **static app files** are served by Vercel's CDN (no personal data in them), **map tiles** are fetched by each student's browser from the tile provider you configure (the provider sees each viewer's IP address and the tile coordinates being viewed), and **e-mail** for sign-up confirmation goes through the auth e-mail sender you configure. List each in the Privacy Policy as a processor or recipient (`DATA_MAP.md`).

## Proposed wording (Privacy Policy, transfers section) - counsel to edit
> We store your account data, profile, messages and location on servers in **[REGION, from VITE_DATA_REGION, e.g. Mumbai, India]**, operated for us by Supabase. We do not copy it to other countries. Your device fetches map images directly from **[tile provider]**, which therefore sees your IP address and the map area you are viewing; it does not receive your account data or your position as a person. Our website files are delivered through Vercel's network. If we ever move data outside India we will tell you first and rely on the transfer rules that apply at that time. [Counsel: confirm against the DPDP Act, 2023 section on transfers and any countries notified as restricted, and the processor terms with Supabase, Vercel and the tile provider.]

## Owner actions
1. Choose the region when creating the Supabase project (cannot be changed later without migrating).
2. Set `VITE_DATA_REGION` in Vercel and make sure PITR / backups are in the same region.
3. Record the tile provider and e-mail sender and add them to `DATA_MAP.md`.
4. Counsel: approve or change the wording above.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
