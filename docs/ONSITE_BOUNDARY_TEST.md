# On-site campus boundary test (owner action, B-01)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: How is the campus boundary checked on foot?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

The campus box is the only thing that decides who can appear on the map. The centre/radius in this repository are **unverified**
(`12.825089, 77.515091`, 300 m). Do this walk once per campus before launch, then set `VITE_CAMPUS_VERIFIED=true`.

Equipment: an Android phone and an iPhone, the staging app, a printed copy of the box from `npm run config:sql`.

1. Print the SQL (`npm run config:sql`) and note `south / west / north / east`. Check them on a map (they should wrap the whole teaching + hostel area and little else).
2. Walk the **perimeter** with the app open and "Go live" on. At each gate and each corner note: inside the campus (map pin visible to a second phone) or outside ("You are outside the campus" / no pin).
3. Check the **four edges** explicitly: just inside and just outside the north, south, east and west edges (the server uses a strict box).
4. Check places the box must **include**: main gate, library, canteens, hostels, sports ground, parking.
5. Check places it must **exclude**: neighbouring roads and buildings, nearby colleges/shops/housing.
6. Stand indoors (library, lab) and confirm the position still lands inside (GPS drift of 10-30 m is normal; widen the radius, not the trust).
7. Record results below, adjust `VITE_CAMPUS_LAT/LNG/RADIUS_M`, re-run `npm run config:sql`, apply it on the server, repeat steps 2-5.

| Point | Expected | Observed (inside/outside) | Date / tester |
|---|---|---|---|
| Main gate | inside | | |
| North edge (just inside / outside) | in / out | | |
| South edge | in / out | | |
| East edge | in / out | | |
| West edge | in / out | | |
| Hostels | inside | | |
| Neighbouring road | outside | | |

Sign-off: `VITE_CAMPUS_VERIFIED=true` is set only by the person who walked it.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
