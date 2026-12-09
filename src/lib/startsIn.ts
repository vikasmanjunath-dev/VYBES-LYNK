/** "in 3 hours" / "in 20 minutes" for something starting within two days; null otherwise. The browser words it in the chosen language. */
export function startsIn(iso: string, lang: string, now = Date.now()): string | null {
  const ms = new Date(iso).getTime() - now;
  if (!(ms > 0) || ms > 48 * 3_600_000) return null;
  const f = new Intl.RelativeTimeFormat(lang, { numeric: 'always' });
  return ms < 3_600_000 ? f.format(Math.max(1, Math.round(ms / 60_000)), 'minute') : f.format(Math.round(ms / 3_600_000), 'hour');
}
