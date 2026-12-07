// Runs a command with deploy.env loaded (plain KEY=value lines, spaces allowed, no shell quoting needed).
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const env = { ...process.env };
if (existsSync('deploy.env')) {
  for (const l of readFileSync('deploy.env', 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=\s*(.*?)\s*$/.exec(l);
    if (m) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}
const [cmd, ...args] = process.argv.slice(2);
process.exit(spawnSync(cmd, args, { stdio: 'inherit', env, shell: false }).status ?? 1);
