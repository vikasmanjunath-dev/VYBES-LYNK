// Pure worker logic for the storage purge queue (S-07). No Deno / network imports so it can be unit-tested with Vitest.
export interface PurgeJob { id: number; bucket: string; path: string }
export interface PurgeDeps {
  claim(limit: number): Promise<PurgeJob[]>;
  remove(bucket: string, paths: string[]): Promise<{ error: { message: string } | null }>;
  done(ids: number[]): Promise<void>;
}
export interface PurgeResult { claimed: number; removed: number; failed: number }

/** Claims queued files, deletes them through the Storage API, and marks only the successfully deleted ones as done. */
export async function runPurge(deps: PurgeDeps, limit = 50): Promise<PurgeResult> {
  const jobs = await deps.claim(limit);
  if (!jobs.length) return { claimed: 0, removed: 0, failed: 0 };
  const byBucket = new Map<string, PurgeJob[]>();
  for (const j of jobs) byBucket.set(j.bucket, [...(byBucket.get(j.bucket) ?? []), j]);
  const doneIds: number[] = [];
  let failed = 0;
  for (const [bucket, list] of byBucket) {
    // a thrown request counts as a failure too, so the other buckets still run and finished jobs are still marked done
    const { error } = await deps.remove(bucket, list.map((j) => j.path)).catch((e: unknown) => ({ error: { message: String(e) } }));
    if (error) failed += list.length; else doneIds.push(...list.map((j) => j.id)); // failed rows stay queued; attempts are capped server-side
  }
  if (doneIds.length) await deps.done(doneIds);
  return { claimed: jobs.length, removed: doneIds.length, failed };
}
