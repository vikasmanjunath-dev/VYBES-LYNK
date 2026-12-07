# Environment variables

> Generated from .env.example by `npm run docs:gen`. Do not edit by hand; change the source and regenerate.

| Variable | Default / example | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | (empty) | Supabase (Project Settings -> API) Leave both empty to run in DEMO MODE (in-browser fake backend, no server needed). |
| `VITE_SUPABASE_ANON_KEY` | (empty) |  |
| `VITE_DEMO_MODE` | `false` | Force demo mode even when Supabase keys are present (true/false) |
| `VITE_CAMPUS_NAME` | `DSATM` | Campus (see README: "Changing the campus") |
| `VITE_CAMPUS_LAT` | `12.825089` | Map centre |
| `VITE_CAMPUS_LNG` | `77.515091` |  |
| `VITE_CAMPUS_RADIUS_M` | `300` | Campus boundary = a square-ish box of this radius (metres) around the centre. The server enforces the same box: run `npm run campus:sql` and execute the output in Supabase. |
| `VITE_CAMPUS_ZONES` | `[{"name":"Library","south":0,"west":0,"north":0,"east":0}]` (optional, commented out) | Optional named areas for "Busy areas" on the map (owner-supplied, real building names and boxes). JSON on ONE line, at most 20: |
| `VITE_ALLOWED_EMAIL_DOMAINS` | `college.edu` | Sign-up validation (the server enforces the same rules: see private.config in the migration) Comma-separated list. Leave empty to allow any email domain. |
| `VITE_USN_REGEX` | `^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$` | JavaScript regex source, matched against the UPPER-CASED USN |
| `VITE_OPERATOR_NAME` | (empty) | Legal identity, printed in the Privacy Policy / Terms (REQUIRED for a real production build) |
| `VITE_DATA_REGION` | (empty) |  |
| `VITE_CONTACT_EMAIL` | (empty) |  |
| `VITE_GRIEVANCE_OFFICER_NAME` | (empty) |  |
| `VITE_GRIEVANCE_OFFICER_EMAIL` | (empty) |  |
| `VITE_LEGAL_REVIEWED` | (empty) | Set to true ONLY after a lawyer has signed off the text (removes the "pending counsel review" banner) |
| `VITE_CAMPUS_VERIFIED` | (empty) | Set to true ONLY after walking the campus boundary (docs/ONSITE_BOUNDARY_TEST.md). Required for a real production build. |
| `VITE_BRANCHES` | `CSE,ISE,AIML,Data Science,ECE,EEE,Mechanical,Civil,Biotech,Architecture` | Dropdown options (comma-separated) |
| `VITE_COURSES` | `B.E.,B.Tech,B.Arch,M.Tech,MBA,MCA` |  |
| `VITE_TILE_URL` | (empty) | Map tiles (REQUIRED for a real production build). The public OpenStreetMap server is a development / demo fallback only: its policy forbids heavy use and it may block you without notice. Use a licensed provider (or self-host) and ALSO add its host to img-src in vercel.json. Example shape:  https://tiles.your-provider.example/{z}/{x}/{y}.png |
| `VITE_TILE_ATTRIBUTION` | (empty) |  |
| `VITE_ERROR_REPORT_URL` | (empty) | Optional: crash reports (R-03). Receives a small scrubbed JSON document (error type, trace, app version, page path); never location, messages or profile content. Leave empty to send nothing. If set, run `npm run csp:apply` so connect-src allows it, and name the provider in the Privacy Policy. |
| `VITE_RELEASE` | (empty) | Shown in crash reports so a bug can be tied to a deploy (e.g. the git SHA) |
