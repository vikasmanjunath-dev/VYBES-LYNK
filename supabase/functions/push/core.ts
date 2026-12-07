export interface PushRow { id: number; title: string; body: string; url: string; tokens: { token: string; platform: string }[] }
export interface PushResponse { status: number; text: string }

/**
 * Is this token gone for good? 404 is FCM's "unregistered". A 400 can also mean the *message* was bad, so it only counts
 * when Google names the registration token: otherwise one broken message would unregister every phone it was sent to.
 */
export function isDeadToken(r: PushResponse): boolean {
  if (r.status === 404) return true;
  return r.status === 400 && /registration[ _-]?token|UNREGISTERED/i.test(r.text);
}

/** Sends every row to every token. One failed request never stops the rest, so the batch is always marked done once. */
export async function deliver(rows: PushRow[], send: (token: string, row: PushRow) => Promise<PushResponse>): Promise<{ sent: number; dead: string[] }> {
  const dead = new Set<string>();
  let sent = 0;
  for (const row of rows) {
    for (const t of row.tokens) {
      if (dead.has(t.token)) continue;
      try {
        const r = await send(t.token, row);
        if (r.status >= 200 && r.status < 300) sent++;
        else if (isDeadToken(r)) dead.add(t.token);
      } catch { /* network trouble: this one notification is dropped, the others still go */ }
    }
  }
  return { sent, dead: [...dead] };
}
