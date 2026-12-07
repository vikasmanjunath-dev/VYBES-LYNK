#!/usr/bin/env node
// B-03: transfer / request model at 1x, 5x, 10x campus size, built from MEASURED payloads (docs/audit-evidence/perf-after.txt,
// 3000 students, 733 live). Everything else is an ASSUMPTION you must replace with your own numbers (flagged below).
// Prices are NOT in this file: pass them as env vars (read them from the vendors' current price pages) or the money cells stay "n/a".
//   EGRESS_USD_PER_GB=.. DB_RPC_USD_PER_MILLION=.. node scripts/ops/cost-model.mjs
const M = { students: 3000, live: 733, snapshotRaw: 126807, snapshotGz: 7837, deltaRaw: 6327, deltaGz: 748 }; // measured
const A = {                                                                                                     // ASSUMPTIONS - edit
  viewerHoursPerDay: Number(process.env.VIEWER_HOURS_PER_DAY ?? 1.0),  // hours a student has the map open per day
  dailyActiveShare:  Number(process.env.DAILY_ACTIVE_SHARE ?? 0.5),    // share of students opening the app on a day
  daysPerMonth:      Number(process.env.DAYS ?? 30),
  snapshotPerHour:   60, deltaPerHour: 180,                            // from the client polling policy (60 s snapshot, 20 s delta)
  liveShare:         M.live / M.students,                              // share of students on the map at once (measured 24.4%)
};
const price = { egress: process.env.EGRESS_USD_PER_GB, rpc: process.env.DB_RPC_USD_PER_MILLION };
const fmt = (n, d = 1) => n.toLocaleString('en-US', { maximumFractionDigits: d });
console.log('size  students  live  gz/snapshot  gz/delta  per-viewer-hour(gz)  requests/day(M)  egress GB/month (gz)  egress GB/month (raw)  est. USD');
for (const x of [1, 5, 10]) {
  const students = M.students * x, live = Math.round(students * A.liveShare);
  const scale = live / M.live;                       // payload per call grows with the number of live pins
  const sGz = M.snapshotGz * scale, dGz = M.deltaGz * scale, sRaw = M.snapshotRaw * scale, dRaw = M.deltaRaw * scale;
  const perHourGz = sGz * A.snapshotPerHour + dGz * A.deltaPerHour;
  const perHourRaw = sRaw * A.snapshotPerHour + dRaw * A.deltaPerHour;
  const viewers = students * A.dailyActiveShare;
  const viewerHours = viewers * A.viewerHoursPerDay * A.daysPerMonth;
  const gbGz = (perHourGz * viewerHours) / 1e9, gbRaw = (perHourRaw * viewerHours) / 1e9;
  const reqDay = (viewers * A.viewerHoursPerDay * (A.snapshotPerHour + A.deltaPerHour)) / 1e6;
  const usd = price.egress ? `$${fmt(gbGz * Number(price.egress) + (price.rpc ? reqDay * A.daysPerMonth * Number(price.rpc) : 0), 2)}` : 'n/a (set prices)';
  console.log(`${x}x`.padEnd(5), String(students).padStart(8), String(live).padStart(5), (fmt(sGz / 1024) + ' KB').padStart(12), (fmt(dGz / 1024, 2) + ' KB').padStart(9),
    (fmt(perHourGz / 1e6, 2) + ' MB').padStart(20), fmt(reqDay, 2).padStart(15), fmt(gbGz).padStart(21), fmt(gbRaw).padStart(22), usd);
}
console.log('\nNote: payload per call scales with the number of live pins, and the number of callers scales with students, so map transfer grows with the SQUARE of campus size.');
console.log('Assumptions in use:', JSON.stringify(A));
