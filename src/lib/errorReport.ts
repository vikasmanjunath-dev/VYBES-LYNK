/**
 * Privacy-safe crash reporting (R-03). Dependency-free; sends nothing unless VITE_ERROR_REPORT_URL is set.
 * A report never contains: coordinates, e-mail addresses, USNs, phone numbers, ids, message text, query strings or app state.
 */
export interface CrashReport {
  kind: 'render' | 'error' | 'unhandledrejection';
  name: string;
  message: string;
  stack: string[];
  components: string[];
  route: string;
  release: string;
  at: string;
}

const MAX_MESSAGE = 160;
const MAX_FRAMES = 8;
const MAX_PER_SESSION = 5;

/** Removes anything that could identify a person or a place from free text. */
export function scrubText(input: string): string {
  return String(input ?? '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\b\d[A-Za-z]{2}\d{2}[A-Za-z]{2,3}\d{3}\b/g, '[usn]')                    // 1MS21CS001
    .replace(/-?\d{1,3}\.\d{3,}\s*[,;]\s*-?\d{1,3}\.\d{3,}/g, '[coords]')              // 12.8251, 77.5151
    .replace(/-?\d{1,3}\.\d{4,}/g, '[num]')                                            // a lone coordinate
    .replace(/\+?\d[\d\s()-]{8,}\d/g, '[number]')                                      // phone-like
    .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/g, '$1')                           // query strings and fragments
    .replace(/\s+/g, ' ')
    .trim();
}

/** "at fn (https://site/assets/index-abc.js:1:234)" -> "fn index-abc.js:1:234" */
export function scrubFrame(line: string): string {
  const m = /^\s*(?:at\s+)?(.*?)\s*\(?(?:[^\s)]*\/)?([^/\s)]+:\d+:\d+)\)?\s*$/.exec(line);
  return m ? `${scrubText(m[1] ?? '')} ${m[2]}`.trim() : scrubText(line).slice(0, 80);
}

/** Component names only (no props), outermost last. */
export function componentNames(stack: string | null | undefined): string[] {
  return (stack ?? '').split('\n').map((l) => /^\s*at\s+([A-Za-z0-9_$.]+)/.exec(l)?.[1]).filter((x): x is string => !!x).slice(0, MAX_FRAMES);
}

export function buildReport(kind: CrashReport['kind'], err: unknown, opts: { componentStack?: string | null; path?: string; release?: string; now?: Date } = {}): CrashReport {
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'non-error thrown');
  return {
    kind,
    name: scrubText(e.name).slice(0, 40) || 'Error',
    message: scrubText(e.message).slice(0, MAX_MESSAGE),
    stack: (e.stack ?? '').split('\n').slice(1, 1 + MAX_FRAMES).map(scrubFrame),
    components: componentNames(opts.componentStack),
    route: (opts.path ?? (typeof location !== 'undefined' ? location.pathname : '')).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id'),
    release: opts.release ?? (import.meta.env.VITE_RELEASE ?? 'dev'),
    at: (opts.now ?? new Date()).toISOString(),
  };
}

export function fingerprint(r: CrashReport): string {
  return `${r.kind}|${r.name}|${r.message}`;
}

type Send = (url: string, body: string) => boolean;
const defaultSend: Send = (url, body) =>
  typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));

const seen = new Set<string>();
let sink: ((r: CrashReport) => void) | null = null;
/** The app's own moderator dashboard: set once at start-up. Works alongside (or instead of) VITE_ERROR_REPORT_URL. */
export function setCrashSink(fn: ((r: CrashReport) => void) | null) { sink = fn; }
let sent = 0;
export function resetReporterForTests() { seen.clear(); sent = 0; }

/** Sends one scrubbed report (at most 5 per page session, no duplicates). Returns what was sent, or null. */
export function reportCrash(kind: CrashReport['kind'], err: unknown, opts: { componentStack?: string | null; url?: string; send?: Send; path?: string; release?: string } = {}): CrashReport | null {
  const url = opts.url ?? (import.meta.env.VITE_ERROR_REPORT_URL as string | undefined) ?? '';
  const report = buildReport(kind, err, opts);
  if ((!url && !sink) || sent >= MAX_PER_SESSION) return null;
  const fp = fingerprint(report);
  if (seen.has(fp)) return null;
  seen.add(fp);
  let delivered = false;
  try { if (url && (opts.send ?? defaultSend)(url, JSON.stringify(report))) delivered = true; } catch { /* reporting must never throw */ }
  try { if (sink) { sink(report); delivered = true; } } catch { /* reporting must never throw */ }
  if (!delivered) return null;
  sent++;
  return report;
}

/** window-level handlers for errors React never sees (event handlers, promises). */
export function installGlobalReporters(target: Window = window) {
  const onError = (ev: ErrorEvent) => { reportCrash('error', ev.error ?? ev.message); };
  const onRejection = (ev: PromiseRejectionEvent) => { reportCrash('unhandledrejection', ev.reason); };
  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);
  return () => { target.removeEventListener('error', onError); target.removeEventListener('unhandledrejection', onRejection); };
}
