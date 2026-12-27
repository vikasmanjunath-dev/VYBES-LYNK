# FEATURES_SPEC: build-ready specs for FEATURES_101

Version: 1.0\
Owner: product owner\
Classification: internal\
Current as of: 2026-12-27

Version 1.0, 2026-12-27. IDs refer to [FEATURES_101](../product/FEATURES_101.md). **All specs here need no SQL, no new Api method, no dependency and no network**, so demo and Supabase modes behave the same by construction. Build in the order listed.

## F0. Foundation (build first; every tool depends on it)

**Files (new unless marked)**
- `src/lib/tools/store.ts` (+ `store.test.ts`)
- `src/hooks/useToolData.ts`
- `src/lib/tools/registry.ts` (+ `registry.test.ts`)
- `src/lib/i18nTools.ts`, `src/hooks/useToolT.ts`
- `src/pages/ToolsPage.tsx` (hub, lazy), `src/tools/<Name>Tool.tsx` (one lazy chunk each)
- edit `src/App.tsx`: two lazy routes `/tools` and `/tools/:tool` (unknown id renders the existing NotFound)
- edit entry points: one link on Dashboard, one on Study (no new tab-bar item)
- edit `src/components/AccountData.tsx`: next to `clearDeviceTraces()` call `eraseTools(userId)`

**Store API**
```ts
toolKey(uid: string, name: string): string                 // `vl-my:${uid}:${name}`
loadTool<T>(uid, name, fallback: T, ok?: (v: unknown) => v is T): T   // bad JSON or shape returns fallback
saveTool(uid, name, value: unknown): boolean               // false when storage is full or blocked: show t('full')
eraseTools(uid, name?: string): number
exportTools(uid): string                                   // {"app":"vybes-lynk","v":1,"data":{name:value}}
importTools(uid, json: string): number                     // throws Error('bad_file'); all-or-nothing; names /^[a-z0-9-]{1,40}$/; max 1 MB
useToolData<T>(name: string, fallback: T): [T, (next: T | ((p: T) => T)) => boolean]   // uid from useAuth().userId
```
Rules: data is namespaced by user id so a second account on a shared phone sees nothing; it is **not** a "trace" (do not add `vl-my:` to `TRACE_PREFIXES`; sign-out keeps it). Reset/corrupt input never crashes. List every list cap (default 200 items, text 500 chars, note body 5000).

**Registry**: `{ id: 'attendance', group: 'study'|'today'|'money'|'commute'|'career'|'wellbeing'|'utility', title: ToolKey, sub: ToolKey, load: () => import(...) }[]`. Test: ids unique, every title/sub key exists in all three languages.

**i18n**: follow `lib/i18nMod.ts`: `TOOLS = { key: [en, hi, kn] } as const`; `useToolT()` returns `(k, vars?) => string` replacing `{name}`. Keeps `i18n.ts` and the initial download unchanged. Below, keys are listed without language text; all go in `i18nTools.ts`. Add its strings to the review sheet script if it reads `i18nMod.ts` by name.

**Hub**: search over translated title and sub, group headings, pin toggle (store name `pins`), `Page` layout, 44 px targets. Keys: `hub_title, hub_search, hub_pin, hub_unpin, hub_none, hub_local ("Kept only on this device"), full, add, save, remove, undo, done, empty`.

**Common demo behaviour** (all specs): nothing to seed; a new demo user sees each tool's empty state with one add action. **Common tests**: pure logic in `src/lib/tools/<id>.ts` with a test written first; one render test per tool for add, persist across remount, and one refusal.

## Specs 1-15

### S01 attendance (N-001, N-002)
Files `lib/tools/attendance.ts`, `src/tools/AttendanceTool.tsx`. Store `attendance: {min: number; subjects: {id,name,held,attended,days: number[]}[]}` (days 0=Mon, used by S14).
`pct(a,h): number` (h=0 gives 100); `canSkip(a,h,min) = max(0, floor(a*100/min) - h)`; `mustAttend(a,h,min) = max(0, ceil((min*h - 100*a)/(100-min)))`; min clamped 1..99, default 85; attended never exceeds held. Buttons Present / Absent / Undo per subject.
Keys `att_title, att_sub, att_min, att_subject, att_days, att_present, att_absent, att_pct, att_skip ({n}), att_need ({n}), att_edge`.
Tests: 8/10@75 skip 0; 9/10@75 skip 2; 5/10@75 need 10; h=0; min 100 clamps.

### S02 marks (N-003, N-015)
`lib/tools/marks.ts`, `src/tools/MarksTool.tsx`. Store `marks: {id,subject,cie: number}[]` (CIE out of 50). Constants: `GRADES=[[90,'O',10],[80,'A+',9],[70,'A',8],[60,'B+',7],[55,'B',6],[50,'C',5],[40,'P',4],[0,'F',0]]`, CIE pass 20/50, SEE out of 100 scaled to 50, SEE pass 35/100, total pass 40.
`gradeFor(total)`; `seeNeeded(cie, target): number|null` = `max(35, ceil((target-cie)*2))`, null when >100 or cie<20. Show "check your scheme" note.
Keys `mk_title, mk_sub, mk_cie, mk_total, mk_need ({n},{g}), mk_no ({g}), mk_cie_low, mk_scheme, mk_lookup`.
Tests: cie 30 pass needs 35; O needs null at cie 39 (102); grade 72 = A 8; cie 19 blocked.

### S03 gpa (N-004, N-005, N-071)
`lib/tools/gpa.ts`, `src/tools/GpaTool.tsx`. Store `gpa: {courses:{id,name,credits,points}[]; sems:{sem,sgpa,credits}[]; target:number}`.
`sgpa(courses): number|null` (credit weighted, 2 dp); `cgpa(sems)`; `neededSgpa(sems, target, remainingCredits): number|null` (null if >10; 0 if already met); `vtuPercent(c) = max(0, round((c-0.75)*10, 2))` with formula shown.
Keys `gpa_title, gpa_sub, gpa_sgpa, gpa_cgpa, gpa_credits, gpa_points, gpa_target, gpa_left, gpa_need ({n}), gpa_unreach, gpa_pct ({p}), gpa_formula`.
Tests: 4@9 + 3@8 = 8.57; unreachable; empty = null; CGPA 8.0 = 72.5.

### S04 exams (N-006, N-020)
`lib/tools/dates.ts` (shared: `daysUntil(iso, now): number` on local calendar days, `dueLabel`), `src/tools/ExamsTool.tsx`. Store `exams: {id,subject,date:'YYYY-MM-DD',time?:string,kit: string[] /* ticked item ids */}[]`. Checklist items fixed: hall, id, pens, calc, water.
Upcoming sorted ascending; past under Done. Keys `ex_title, ex_sub, ex_date, ex_time, ex_today, ex_tomorrow, ex_days ({n}), ex_past, ex_kit, ex_k_hall, ex_k_id, ex_k_pens, ex_k_calc, ex_k_water`.
Tests: same day = 0 late at night; month and year boundary; past sorted out.

### S05 syllabus (N-007)
`src/tools/SyllabusTool.tsx`, `lib/tools/syllabus.ts`. Store `syllabus: {id,subject,modules:{id,name,done}[]}[]` (preset 5 modules on add, renameable). `covered(s)` percent; overall percent. Use a native `progress` with a text value.
Keys `sy_title, sy_sub, sy_module ({n}), sy_covered ({p}), sy_overall`.
Tests: 2/5 = 40; no modules = 0.

### S06 revision (N-008)
`lib/tools/revision.ts`, `src/tools/RevisionTool.tsx`. Reads `syllabus` and `exams` stores; no store of its own. `plan(modules: string[], today, examDate): {date, items: string[], revision: boolean}[]`: days = today..exam-1; last day is "revise all"; earlier days take modules round-robin chunked so each appears at least once; extra days repeat in spaced order (module i again at +1, +3, +7). One day or less: single revise-all day. Cap 120 days.
Keys `rv_title, rv_sub, rv_pick, rv_all, rv_none ("Add an exam and a syllabus first"), rv_noplan`.
Tests: every module present; last day revision; more modules than days.

### S07 cards (N-009, N-019)
`lib/tools/cards.ts`, `src/tools/CardsTool.tsx`. Store `cards: {id,name,cards:{id,front,back}[]}[]` (max 30 decks, 200 cards). Review queue: `next(queue, knew): queue` removes a known card, re-inserts a missed one 3 places later; end shows counts. Share: `encodeDeck(d) = 'VLD1:' + JSON.stringify({n, c:[[f,b]]})`; `decodeDeck(text)` validates prefix, sizes, strings; renders as text only. Copy with `shareOrCopy`.
Keys `fc_title, fc_sub, fc_deck, fc_front, fc_back, fc_review, fc_show, fc_knew, fc_again, fc_done ({n},{m}), fc_share, fc_import, fc_bad`.
Tests: round trip with Kannada and newlines; bad text throws; queue ends when all known.

### S08 due (N-010, N-097)
`lib/tools/dues.ts`, `src/tools/DueTool.tsx`, `components/DueToday.tsx` (lazy card on Dashboard, renders nothing when empty). Store `due: {id,title,kind:'assignment'|'lab'|'record'|'other',date,done}[]`. `dueNow(uid, now)` also gathers fees (S20) and books (S31) later. Overdue said in words, not colour only.
Keys `du_title, du_sub, du_kind_assignment, du_kind_lab, du_kind_record, du_kind_other, du_overdue, du_today, du_card`.
Tests: ordering open-by-date then done; card hidden when nothing due.

### S09 today (N-021, N-022)
`lib/tools/today.ts`, `src/tools/TodayTool.tsx`. Sources: `api.timetable.get()`, `api.events.list({scope:'going'})` (filter to today, not cancelled), stores `due`, `exams`, `rooms` (`{[slotKey:'day-start']: string}` label typed here). `agenda(...)` returns time-ordered items; `nextClass(slots, now): {slot, state:'now'|'later'|'other_day', minutes, dayOffset}|null`. Use `useMinuteTick`, `useAsync`, `ErrorState` with retry; local items still show if a call fails.
Keys `td_title, td_sub, td_now ({n}), td_next ({n}), td_tomorrow, td_free, td_room, td_no_tt, td_class`.
Tests: during class; after last class wraps to next weekday; Sunday to Monday.

### S10 class calendar file (N-023, N-095 print)
`lib/tools/classIcs.ts`; button on TodayTool. `classesToIcs(slots, rooms, exams, now, label): string`: one VEVENT per slot with `RRULE:FREQ=WEEKLY;COUNT=20`, DTSTART = next occurrence in local time (floating, no Z); exams as all-day. Export `fold`/`esc` from `lib/ics.ts` (small Edit) and reuse. Save with `useDownload()('classes.ics', blob)`.
Keys `ics_add, ics_label`.
Tests: Monday slot from a Wednesday lands next Monday; lines folded; no CR injection from a room label.

### S11 free slots text (N-028, N-030)
`lib/tools/freeText.ts`; buttons on TodayTool. `freeText(slots, t)` uses `freeWindows(slots, [])` with `dayName`/`fmtRange`; `morningText(agenda)`. `shareOrCopy`; toast on copied.
Keys `fr_share, fr_head, fr_none, fr_morning, copied`.
Tests: fully busy day omitted; empty timetable refuses with `td_no_tt`.

### S12 clash warning (N-025)
`lib/tools/clash.ts`, `components/ClashNote.tsx` on EventPage (small Edit). `clashes(event, slots, exams): {kind:'class'|'exam', label}[]` using local weekday and minutes; end defaults to start+60. Warning text only; RSVP unaffected; silent if timetable fails to load.
Keys (main `i18n.ts`, EN/HI/KN, since EventPage is not a tool) `ev.clashClass`, `ev.clashExam`.
Tests: partial overlap; back-to-back is not a clash.

### S13 budget (N-031, N-035)
`lib/tools/budget.ts`, `src/tools/BudgetTool.tsx`. Store `budget: {limit, spends:{id,amount,cat:'food'|'travel'|'study'|'fun'|'other',note,date}[]}`; amounts as integer paise. `monthStats(b, now): {spent, left, perDay, byCat}`; perDay = max(0,left)/days left including today. Format with `toLocaleString('en-IN',{style:'currency',currency:'INR'})`. Cap 500 spends per month, keep 6 months.
Keys `bg_title, bg_sub, bg_limit, bg_amount, bg_note, bg_spent, bg_left, bg_over, bg_perday, bg_cat_food, bg_cat_travel, bg_cat_study, bg_cat_fun, bg_cat_other, bg_no ("No payments are made here")`.
Tests: 3000 budget, 1000 spent, 10 days left = 200; other month excluded; negative and non-number refused.

### S14 leave planner (N-029)
`lib/tools/attendance.ts` add `afterLeave(subjects, from, to): {id, pct, under}[]`: each date in range whose weekday is in `subject.days` adds 1 held. Range max 60 days. Panel inside AttendanceTool. Keys `lv_title, lv_from, lv_to, lv_after ({p}), lv_under`.
Tests: inclusive range; Sunday ignored unless listed; reversed dates refused.

### S15 bill split (N-032)
`lib/tools/split.ts`, `src/tools/SplitTool.tsx`; no store. `splitEqual(paise, n): number[]` (remainder spread 1 paisa each); `splitWeighted(paise, weights)` (largest remainder). 2..30 people, names optional. Copy result with `shareOrCopy`.
Keys `sp_title, sp_sub, sp_total, sp_people, sp_name, sp_share, sp_each, sp_copy`.
Tests: 100.00 / 3 sums exactly; weights with zero; refuses n<2.

## Specs 16-34 (rest of tier 1)

### S16 bus (N-038, N-039)
`lib/tools/bus.ts`, `src/tools/BusTool.tsx`. Store `bus: {travel: number /*min*/, routes:{id,name,times: number[]}[]}` (minutes after midnight; no preset timings, the student types them). `nextBus(times, nowMin): {time, tomorrow}|null`; `leaveBy(firstClassStart, travel) = max(0, start - travel)` using today's first slot from `api.timetable.get()`, else next class day. `useMinuteTick`.
Keys `bus_title, bus_sub, bus_route, bus_time, bus_next ({t}), bus_tomorrow ({t}), bus_travel, bus_leave ({t}), bus_none`.
Tests: after last wraps; 540-45=495.

### S17 helplines and support (N-042, N-065)
`src/tools/HelpTool.tsx`, constant list in `lib/tools/helplines.ts`: 112 (emergency), 181 (women helpline), 1091 (women police), 14416 (Tele-MANAS), 18001805522 (national anti-ragging). `tel:` anchors, static, no store, works offline once loaded. Short "what to do" steps for ragging and harassment; link to `/safety` and the existing report flow. Add a link from SafetyPage (small Edit). No campus numbers preset.
Keys `hl_title, hl_sub, hl_112, hl_181, hl_1091, hl_14416, hl_ragging, hl_call ({n}), hl_step_safe, hl_step_tell, hl_step_keep, hl_step_report, hl_safety`.
Tests: every number digits only; hrefs rendered.

### S18 placements (N-047)
`lib/tools/jobs.ts`, `src/tools/JobsTool.tsx`. Store `jobs: {id,company,role,stage:'saved'|'applied'|'test'|'interview'|'offer'|'closed',date?,note}[]`. `sortJobs`: nearest future date, then undated, closed last. Filter by stage with `Segmented`.
Keys `jb_title, jb_sub, jb_company, jb_role, jb_stage, jb_date, jb_note, jb_st_saved, jb_st_applied, jb_st_test, jb_st_interview, jb_st_offer, jb_st_closed, jb_all`.
Tests: order; past date not "upcoming".

### S19 resume (N-048)
`lib/tools/resume.ts`, `src/tools/ResumeTool.tsx`. Store `resume: {headline,email,phone,links:string[],edu:{title,detail,year}[],projects:{title,detail}[],skills:string}`; name/branch/year/interests prefilled from `useAuth().profile`, age and USN never prefilled. Preview as semantic HTML; `window.print()` with a `@media print` rule hiding everything but `#resume-sheet` (add to global CSS). On native (`isNative`) offer a plain-text `resume.txt` via `useDownload` instead. Links: only `https:`.
Keys `rs_title, rs_sub, rs_headline, rs_email, rs_phone, rs_link, rs_edu, rs_projects, rs_skills, rs_print, rs_text, rs_private`.
Tests: `toText` omits empty sections; `javascript:` link dropped.

### S20 fees and scholarships (N-034)
`src/tools/FeesTool.tsx` using `dates.ts`. Store `fees: {id,title,date,docs:{id,name,done}[],done}[]`. Feeds `dueNow`.
Keys `fe_title, fe_sub, fe_item, fe_due, fe_doc, fe_docs ({n},{m}), fe_note ("Pay only through your college's own channel")`.
Tests: overdue label; included in dueNow.

### S21 eligibility (N-050)
`lib/tools/eligible.ts`, `src/tools/EligibilityTool.tsx`; no store (prefills CGPA from `gpa`). `check(me:{cgpa,tenth,twelfth,backlogs,history}, rule:{minCgpa,minTenth,minTwelfth,maxBacklogs,allowHistory}): ('cgpa'|'tenth'|'twelfth'|'backlogs'|'history')[]`; blank rule field is not checked; blank own value with a set rule fails that rule.
Keys `el_title, el_sub, el_mine, el_rule, el_cgpa, el_tenth, el_twelfth, el_backlogs, el_history, el_ok, el_fail, el_note`.
Tests: boundary equal passes; blanks.

### S22 activity points (N-056)
`src/tools/PointsTool.tsx`. Store `points: {goal:number /*100*/, items:{id,title,points,date}[]}`. Total and remaining, never negative. Keys `pt_title, pt_sub, pt_goal, pt_activity, pt_points, pt_total ({n}), pt_left ({n}), pt_note`.
Tests: sum, cap display at goal.

### S23 get home safe (N-066)
`src/tools/SafeWalkTool.tsx`. Store `safewalk: {contactName, message}`; no location, no timers that claim to alert anyone. Buttons: Share "I'm leaving", "I've reached" via `shareOrCopy`; state clearly "Nothing is sent automatically". Link to `/tools/help`.
Keys `sw_title, sw_sub, sw_name, sw_msg_leave, sw_msg_reach, sw_leave, sw_reach, sw_manual, sw_check_battery, sw_check_route, sw_check_tell`.
Tests: share called with the typed message; no geolocation call.

### S24 newcomer guide (N-068)
`src/tools/NewcomerTool.tsx`. Store `newcomer: string[]` (ticked ids). Steps with links: profile, quiz (`/profile`), find, circles, events, timetable (`/study`), safety (`/safety`), help (`/tools/help`). Keys `nc_title, nc_sub, nc_done ({n},{m}), nc_profile, nc_find, nc_circle, nc_event, nc_timetable, nc_safety, nc_help, nc_open`.
Tests: every link is a registered route.

### S25 hub search and pins (N-091)
Covered by F0; add tests: search matches Hindi title; pinned first, order stable.

### S26 backup and erase (N-092, N-093)
`src/tools/DataTool.tsx` using `exportTools/importTools/eraseTools`. Export via `useDownload('vybes-lynk-tools.json')`; import `<input type=file accept=".json,application/json">`; confirm with `Modal` before replace and before erase. Include in `DeviceDataSection` a link to it.
Keys `dt_title, dt_sub, dt_export, dt_import, dt_bad, dt_done ({n}), dt_erase, dt_erase_one, dt_confirm`.
Tests: round trip; another user's keys and `vl-lang` untouched; oversized and malformed refused with nothing written.

## Specs 35+ (tier 2; numbering continues at S27)

### S27 todo (N-011)
`src/tools/TodoTool.tsx`. Store `todo: {id,text,when:'today'|'later',done}[]`; delete shows toast with Undo. Keys `tdo_title, tdo_sub, tdo_item, tdo_today, tdo_later, tdo_clear_done`. Tests: undo restores at same index.

### S28 focus timer (N-012, N-064)
`lib/tools/focus.ts`, `src/tools/FocusTool.tsx`. Store `focus: {startedAt: number|null, len: 25|50, log: Record<date, minutes>}`; time computed from `startedAt` (survives background and reload), never from tick counts. `useKeepAwake` while running; break banner at end. Keys `fo_title, fo_sub, fo_start, fo_stop, fo_left ({t}), fo_today ({n}), fo_break`. Tests: fake timers; stop early adds floor minutes; stale start capped at len.

### S29 study gaps plan (N-013)
`lib/tools/studyPlan.ts`, panel `src/tools/StudyPlanTool.tsx`. `fill(slots, subjects, perDay): {day,start,end,subject}[]` over `freeWindows(slots, [])`, 60-min blocks, round-robin; reads subjects from `attendance` else `syllabus`. Keys `pl_title, pl_sub, pl_perday, pl_none`. Tests: no overlap with slots; deterministic.

### S30 backlogs (N-014)
`src/tools/BacklogTool.tsx`. Store `backlog: {id,subject,sem,attempts,date?,cleared}[]`. Keys `bl_title, bl_sub, bl_sem, bl_attempts, bl_next, bl_cleared, bl_active`. Tests: cleared move out.

### S31 library (N-044)
`src/tools/LibraryTool.tsx`. Store `library: {rate:number, books:{id,title,due,returned}[]}`; `fine(due, now, rate)`. Feeds `dueNow`. Keys `lb_title, lb_sub, lb_book, lb_due, lb_rate, lb_fine ({n}), lb_returned`. Tests: due today = 0; 3 days x 2 = 6.

### S32 notes (N-016, N-017)
`lib/tools/notes.ts`, `src/tools/NotesTool.tsx`. Store `notes: {id,subject,title,body,updated}[]` (max 200, body 5000; on `saveTool` false keep text on screen). `search(notes, q)` on title and body; `toText(notes)` grouped by subject, downloaded with `useDownload('notes.txt')`. Keys `nt_title, nt_sub, nt_subject, nt_head, nt_body, nt_search, nt_export`. Tests: search case-insensitive; export grouping.

### S33 emergency card and contacts (N-041, N-101)
`src/tools/ContactsTool.tsx`. Store `contacts: {blood?, allergies?, items:{id,label,phone}[]}`; `tel:` only for `/^\+?[0-9 ]{3,15}$/`. State "Stored only on this device". Keys `ct_title, ct_sub, ct_label, ct_phone, ct_blood, ct_allergy, ct_bad, ct_local`. Tests: invalid number gets no link.

### S34 habits (N-062)
`lib/tools/habits.ts`, `src/tools/HabitsTool.tsx`. Store `habits: {id,name,days: string[]}[]`; `streak(days, today)` counts back from today, or yesterday if today not yet ticked. Keys `hb_title, hb_sub, hb_habit, hb_done_today, hb_streak ({n})`. Tests: gap resets; month boundary.

### S35 mood and breathing (N-059, N-060)
`src/tools/CalmTool.tsx`. Store `mood: Record<date, 1|2|3|4|5>` (keep 90 days). 30-day strip with a text list alternative. Breathing 4-4-6 cycle; with reduced motion (`lib/motionPref`) text cues only. Low mood shows link to `/tools/help`; no diagnosis. Keys `cm_title, cm_sub, cm_how, cm_m1..cm_m5, cm_private, cm_breathe, cm_in, cm_hold, cm_out, cm_help`. Tests: one entry per day overwrites; prune.

### S36 random picker (N-073, N-074)
`lib/tools/pick.ts`, `src/tools/PickTool.tsx`; no store. `shuffle(xs, rand)`; `teams(names, k, rand)` sizes differ by at most 1; dice and coin with `aria-live`. Names one per line, max 100. Keys `pk_title, pk_sub, pk_names, pk_teams, pk_team ({n}), pk_one, pk_coin, pk_dice, pk_heads, pk_tails, pk_result ({x})`. Tests: seeded rand; all used once.

### S37 word counter (N-077)
`lib/tools/words.ts`, `src/tools/WordsTool.tsx`; no store. `count(text): {words,chars,sentences}` using `/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu` and code points (sentence ends `.!?।`). Keys `wc_title, wc_sub, wc_text, wc_words, wc_chars, wc_sent`. Tests: Kannada and Hindi words not split at vowel signs; emoji counts 1.

### S38 QR maker (N-079)
`src/tools/QrTool.tsx` with existing `components/QrCode` (lazy) and `lib/qr` (catch its error for long text). No store, value never leaves the device. Keys `qr_title, qr_sub, qr_text, qr_long, qr_label`. Tests: long text shows `qr_long`.

### S39 presentation timer and stopwatch (N-080, N-072)
`lib/tools/clock.ts`, `src/tools/TimerTool.tsx`. Timestamps, not ticks. Cue at 75% and 100% as words plus colour, announced once; `navigator.vibrate?.(200)`. Stopwatch with laps. Keys `tm_title, tm_sub, tm_len, tm_start, tm_stop, tm_reset, tm_lap, tm_wrap, tm_up`. Tests: cue thresholds; laps.

### S40 report (N-094)
`lib/tools/report.ts`, `src/tools/ReportTool.tsx`: read-only over `attendance`, `budget`, `focus`, `due`. Missing stores show nothing. Keys `rp_title, rp_sub, rp_att, rp_spend, rp_focus, rp_done`. Tests: numbers equal source functions.

### S41 clubs: minutes (N-081)
`src/tools/MinutesTool.tsx`. Store `minutes: {id,title,date,notes,actions:{id,what,who,due,done}[]}[]`; export text via `shareOrCopy`. Keys `mn_title, mn_sub, mn_head, mn_notes, mn_action, mn_who, mn_due, mn_share`. Tests: text lists owner and date.

### S42 clubs: event planner (N-082, N-085)
`lib/tools/plan.ts`, `src/tools/PlannerTool.tsx`. Store `planner: {id,name,tasks:{id,text,done}[],costs:{id,item,planned,spent}[],shifts:{id,who,start,end}[]}[]`; `overlaps(shifts)` flags same person in two overlapping shifts and refuses the second. Keys `ep_title, ep_sub, ep_event, ep_task, ep_item, ep_planned, ep_spent, ep_total, ep_who, ep_from, ep_to, ep_clash`. Tests: totals; overlap, back-to-back allowed.

### S43 event poster (N-083)
`components/EventPoster.tsx`, button on EventPage only when `is_mine` (small Edit). Printable title, time, venue, QR of the plain event address (reuse the address the existing share uses; never the check-in path). Main i18n key `ev.poster`, `ev.posterScan` (EN/HI/KN). Tests: URL has no `checkin`.

### S44 interview practice (N-051)
`src/tools/InterviewTool.tsx`. Fixed question keys plus own questions, store `interview: {own:string[], notes: Record<string,string>}`; 60/120 s timer (reuse `clock.ts`). Keys `iv_title, iv_sub, iv_next, iv_time, iv_note, iv_own, iv_q1..iv_q10`. Tests: no immediate repeat.

### S45 aptitude drill (N-052)
`lib/tools/drill.ts`, `src/tools/DrillTool.tsx`. `question(rand, level): {text, answer:number}` (+ - x, exact division, percentages with integer results); 10 per round; store `drill: {best: Record<level, {score, secs}>}`. Private; no sharing. Keys `dr_title, dr_sub, dr_level, dr_answer, dr_right, dr_wrong ({n}), dr_score ({n}), dr_best ({n})`. Tests: 1000 seeded questions all integer and consistent.

### S46 certificates and portfolio (N-049, N-054)
`src/tools/PortfolioTool.tsx`. Store `portfolio: {id,kind:'cert'|'project'|'skill',title,detail,url?,show}[]`; only `https:` links (helper shared with S19); "Share summary" includes `show` items. Keys `pf_title, pf_sub, pf_kind_cert, pf_kind_project, pf_kind_skill, pf_name, pf_detail, pf_link, pf_include, pf_share`. Tests: hidden items excluded; bad link dropped.

### S47 rooms and holidays (N-040, N-024)
`src/tools/PlacesTool.tsx`. Stores `places: {id,name,block,floor,note}[]`, `holidays: {id,name,date}[]`; search; upcoming first. Keys `pc_title, pc_sub, pc_name, pc_block, pc_floor, pc_note, pc_search, pc_holidays, pc_days ({n})`. Tests: past holidays hidden.

### S48 lent and borrowed (N-033)
`src/tools/OweTool.tsx`. Store `owe: {id,who,amount /*paise*/,dir:'lent'|'borrowed',note,settled}[]`; `net(items)` per name (case-insensitive trim). Nothing is sent to anyone. Keys `ow_title, ow_sub, ow_who, ow_lent, ow_borrowed, ow_net_in ({n}), ow_net_out ({n}), ow_settle`. Tests: netting; settled excluded.

### S49 unit and base converter (N-069)
`lib/tools/convert.ts`, `src/tools/ConvertTool.tsx`; bases 2/8/10/16 (BigInt, reject invalid digits), length, mass, temperature, data size. Keys `cv_title, cv_sub, cv_from, cv_to, cv_value, cv_bad, cv_length, cv_mass, cv_temp, cv_data, cv_base`. Tests: 1010b=10; 100C=212F; "2" invalid in binary.

### S50 semester progress and goals (N-026, N-057)
`src/tools/SemesterTool.tsx`. Store `semester: {start,end,goals:{id,text,done}[], archive:{name,goals}[]}`; `week(start,end,now): {n,of,pct}` clamped. Keys `sm_title, sm_sub, sm_start, sm_end, sm_week ({n},{m}), sm_goal, sm_archive, sm_past`. Tests: before start = 0; after end = 100; end before start refused.

## Build notes
- Ship in batches: F0 + S01-S05, then `npx vitest run src/lib/tools src/tools --maxWorkers=2`, then continue.
- One PRD for the whole module (`docs/product/PRD_16_STUDENT_TOOLS.md`) and one DATA_RETENTION row ("`vl-my:<uid>:*`, device only, erased by the user or on account deletion").
- Server data export (`private.export_extras`) is unaffected: nothing leaves the device. The Profile export copy should not claim to include tool data; S26 is its export.
- Not specified here (need SQL, later): N-086..N-090.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-27 | engineering | Created |
