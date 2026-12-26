export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** System share sheet, else (absent or refused) the clipboard. Closing the sheet is not a failure. */
export async function shareOrCopy(data: ShareData, fallback: string): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try { await navigator.share(data); return 'shared'; }
    catch (e) { if ((e as { name?: string }).name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(fallback); return 'copied'; }
  catch { return 'failed'; }
}
