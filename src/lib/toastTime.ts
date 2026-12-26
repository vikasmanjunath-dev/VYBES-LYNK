/** How long a toast stays: reading time for its text (about 15 characters a second) on top of a floor; errors stay longer. */
export function toastMs(title: string, body: string | undefined, tone: string | undefined): number {
  const floor = tone === 'error' ? 6000 : 4000;
  const reading = Math.round(((title.length + (body?.length ?? 0)) / 15) * 1000);
  return Math.min(12_000, Math.max(floor, 2000 + reading));
}
