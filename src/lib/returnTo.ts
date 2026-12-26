/** Where to go after logging in: the page a signed-out visitor asked for, and only ever a path inside the app. */
export function returnPath(state: unknown, fallback = '/dashboard'): string {
  const from = (state as { from?: unknown } | null)?.from;
  if (typeof from !== 'string' || !/^\/(?![/\\])/.test(from)) return fallback;
  return /^\/(login|signup)([/?#]|$)/.test(from) ? fallback : from;
}
