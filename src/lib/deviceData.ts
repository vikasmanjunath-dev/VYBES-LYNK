/** Activity traces this app keeps on the device (not settings, and not safety rate limits). Listed so people can see and wipe them. */
export const TRACE_PREFIXES = ['vl-activity', 'vl-profile-nudge:', 'vl-ss:', 'vl-recent:', 'vl-star:', 'vl-suggest-dismissed:', 'vl-digest-seen:', 'vl-prompt-answered', 'vl-quiz-skip:'] as const;

const isTrace = (k: string) => TRACE_PREFIXES.some((p) => k.startsWith(p));

function keysOf(s: Storage): string[] {
  try { return Object.keys(s).filter(isTrace); } catch { return []; }
}

/** How many remembered items (drafts, filters, recent searches, dismissed suggestions) are on this device. */
export function countDeviceTraces(): number {
  try { return keysOf(localStorage).length + keysOf(sessionStorage).length; } catch { return 0; }
}

/** Removes the traces above. Language, theme, notification and quiet-hour settings and the daily meet-up share limit are kept. */
export function clearDeviceTraces(): number {
  let n = 0;
  for (const s of [localStorage, sessionStorage]) for (const k of keysOf(s)) { try { s.removeItem(k); n++; } catch { /* ignore */ } }
  return n;
}

/** Student tools' own data (`vl-my:<user>:<tool>`). Deliberately not a trace: erased from the backup tool or with the account. */
export const TOOL_PREFIX = 'vl-my:';
