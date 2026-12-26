/** Rejects when `work` has not settled in `ms`, so a stalled network cannot hold up what must happen next. */
export async function within<T>(ms: number, work: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}
