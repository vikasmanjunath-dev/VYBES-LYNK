// Turns the registrar's student list (CSV) into SQL for the USN roster. Nothing is stored in the repository.
// Usage: node scripts/roster-sql.mjs students.csv [batch-name] > roster.sql   then run roster.sql in the Supabase SQL editor.
// CSV header (case-insensitive): usn[,email]   -  "email" is optional; when present the sign-up mailbox must match it (strong binding).
import fs, { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CHUNK = 2000;
const q = (s) => s.replace(/'/g, "''");
// Excel and Sheets wrap cells in quotes; without this every quoted USN would be rejected as invalid.
const cell = (v) => (v ?? '').trim().replace(/^"(.*)"$/s, '$1').replace(/""/g, '"').trim();

// A quoted cell may hold the separator ("Rao, Asha"); splitting on every comma would shift the columns.
export const splitCsv = (line) => { const out = ['']; let quoted = false; for (const ch of line) { if (ch === '"') quoted = !quoted; if (ch === ',' && !quoted) out.push(''); else out[out.length - 1] += ch; } return out; };

/** The SQL statements for a roster CSV, or null when there is no "usn" column. */
export function rosterSql(csv, batch) {
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const head = splitCsv(lines.shift() ?? '').map((h) => cell(h).toLowerCase());
  const iu = head.indexOf('usn'), ie = head.indexOf('email');
  if (iu < 0) return null;
  const rows = lines.map((l) => { const c = splitCsv(l); const email = ie >= 0 ? cell(c[ie]) : ''; return { usn: cell(c[iu]), ...(email ? { email } : {}) }; });
  const statements = [];
  for (let i = 0; i < rows.length; i += CHUNK) {
    statements.push(`select * from private.import_usn_roster('${q(JSON.stringify(rows.slice(i, i + CHUNK)))}'::jsonb, '${q(batch)}');`);
  }
  return { rows: rows.length, statements };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, batch = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
  if (!file) { console.error('usage: node scripts/roster-sql.mjs students.csv [batch-name]'); process.exit(2); }
  const out = rosterSql(fs.readFileSync(file, 'utf8'), batch);
  if (!out) { console.error('CSV needs a "usn" column'); process.exit(2); }
  console.log('-- Generated roster import. Rows with an invalid USN or e-mail are skipped and counted by the server.');
  out.statements.forEach((x) => console.log(x));
  console.error(`${out.rows} rows -> ${out.statements.length} statement(s)`);
}
