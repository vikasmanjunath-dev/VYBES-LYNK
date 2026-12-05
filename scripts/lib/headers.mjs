// Security headers for the static host (Vercel). One place builds them, one place checks them.

/** "https://abcd.supabase.co/rest/v1" -> "abcd.supabase.co"; "" / junk -> "" */
export function hostOf(url) {
  try { return new URL(String(url).replace('{s}', 'a').replace(/\{[xyz]\}/g, '0')).host; } catch { return ''; }
}

/** Tile URL templates often use {s} subdomains: allow that whole family with a wildcard. */
export function tileHostPattern(tileUrl) {
  if (!tileUrl) return '';
  const host = hostOf(tileUrl);
  if (!host) return '';
  return /\{s\}/.test(tileUrl.split('/')[2] ?? '') ? '*.' + host.split('.').slice(1).join('.') : host;
}

/**
 * @param {{ supabaseUrl?: string, tileUrl?: string, demo?: boolean }} o
 * demo = a demo-only deploy (no backend): allow the public OSM tiles used by the demo fallback, and no Supabase hosts.
 */
export function buildCsp({ supabaseUrl = '', tileUrl = '', errorReportUrl = '', demo = false } = {}) {
  const sb = hostOf(supabaseUrl);
  const tiles = tileHostPattern(tileUrl) || (demo ? 'tile.openstreetmap.org' : '');
  const img = ["'self'", 'data:', 'blob:'];
  const connect = ["'self'"];
  if (sb) { img.push(`https://${sb}`); connect.push(`https://${sb}`, `wss://${sb}`); }
  if (tiles) img.push(`https://${tiles}`);
  const errHost = hostOf(errorReportUrl);
  if (errHost) connect.push(`https://${errHost}`);
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",          // inline style="" from Leaflet / Framer Motion; no <style> elements are allowed
    `img-src ${img.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export const STATIC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // No "preload": that is a long-lived public commitment the owner must choose (see docs/RELEASE_CHECKLIST.md).
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
};

/** vercel.json for the given hosts. */
export function buildVercelConfig(o) {
  const headers = { ...STATIC_HEADERS, 'Content-Security-Policy': buildCsp(o) };
  return {
    rewrites: [{ source: '/(.*)', destination: '/index.html' }],
    headers: [{ source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }],
  };
}

/** Compare what a deployed site actually sends with what we expect. Returns a list of problems (empty = fine). */
export function checkServedHeaders(served, expected) {
  const get = (k) => served[k.toLowerCase()] ?? served[k] ?? '';
  const problems = [];
  for (const [k, v] of Object.entries(expected)) {
    const got = get(k);
    if (!got) problems.push(`${k}: missing`);
    else if (got.trim() !== v.trim()) problems.push(`${k}: differs\n    expected ${v}\n    served   ${got}`);
  }
  const csp = get('Content-Security-Policy');
  if (/unsafe-eval/.test(csp)) problems.push("Content-Security-Policy allows 'unsafe-eval'");
  if (/script-src[^;]*unsafe-inline/.test(csp)) problems.push("Content-Security-Policy allows inline scripts");
  if (/\*\.supabase\.co/.test(csp)) problems.push('Content-Security-Policy still allows every Supabase project (*.supabase.co)');
  if (/__[A-Z_]+__/.test(csp)) problems.push('Content-Security-Policy still contains a placeholder');
  return problems;
}
