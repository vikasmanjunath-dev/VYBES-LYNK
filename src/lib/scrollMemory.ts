/** Where each history entry was scrolled to, so Back returns you to the same spot. In memory only. */
const positions = new Map<string, number>();
export const saveScroll = (key: string, top: number): void => { positions.set(key, top); if (positions.size > 50) positions.delete(positions.keys().next().value!); };

/** Scrolls once the content is tall enough (lists load after the page). Returns a cancel function. */
export function restoreScroll(el: { scrollTop: number; scrollHeight: number; clientHeight: number; addEventListener?: HTMLElement['addEventListener']; removeEventListener?: HTMLElement['removeEventListener'] }, key: string, tries = 50, wait = 100): () => void {
  const top = positions.get(key) ?? 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = (left: number) => {
    if (el.scrollHeight - el.clientHeight >= top || left <= 0) { el.scrollTop = top; return; }
    timer = setTimeout(() => step(left - 1), wait);
  };
  if (top > 0) step(tries);
  // never fight the person: the first touch or wheel stops waiting
  const stop = () => clearTimeout(timer);
  for (const type of ['wheel', 'touchstart'] as const) el.addEventListener?.(type, stop, { once: true, passive: true });
  return () => { stop(); for (const type of ['wheel', 'touchstart'] as const) el.removeEventListener?.(type, stop); };
}
