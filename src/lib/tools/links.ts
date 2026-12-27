/** Only https links are ever turned into links. */
export function safeUrl(v: string): string | null {
  try { const u = new URL(v.trim()); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}
