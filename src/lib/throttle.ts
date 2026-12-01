/** Leading + trailing throttle: runs at once, then at most once per `ms`. Unlike a trailing debounce it cannot starve under a steady stream of events. */
export function throttled(fn: () => void, ms: number) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const call = () => {
    const wait = last + ms - Date.now();
    if (wait <= 0) { clearTimeout(timer); timer = undefined; last = Date.now(); fn(); return; }
    if (!timer) timer = setTimeout(() => { timer = undefined; last = Date.now(); fn(); }, wait);
  };
  call.cancel = () => { clearTimeout(timer); timer = undefined; };
  return call;
}

/** setInterval that stays quiet while the tab is hidden and refreshes once when it becomes visible again. */
export function visiblePoll(fn: () => void, ms: number): () => void {
  const id = setInterval(() => { if (document.visibilityState !== 'hidden') fn(); }, ms);
  const onVisible = () => { if (document.visibilityState === 'visible') fn(); };
  document.addEventListener('visibilitychange', onVisible);
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
}

export interface AdaptivePollOptions {
  /** Interval while the person is using the app. */
  activeMs: number;
  /** Slower interval once there has been no input for `idleAfterMs`. */
  idleMs: number;
  idleAfterMs: number;
}

/**
 * Polls every `activeMs` while the person interacts, every `idleMs` after `idleAfterMs` without any input, and not at all while
 * the tab is hidden. Runs once straight away when the tab becomes visible again or when an idle person touches the screen.
 */
export function adaptivePoll(fn: () => void, opts: AdaptivePollOptions): () => void {
  let lastInput = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const idle = () => Date.now() - lastInput >= opts.idleAfterMs;
  const schedule = () => {
    clearTimeout(timer);
    if (stopped) return;
    timer = setTimeout(() => { if (document.visibilityState !== 'hidden') fn(); schedule(); }, idle() ? opts.idleMs : opts.activeMs);
  };
  const onInput = () => {
    const wasIdle = idle();
    lastInput = Date.now();
    if (wasIdle && document.visibilityState !== 'hidden') { fn(); schedule(); }
  };
  const onVisible = () => { if (document.visibilityState === 'visible') { lastInput = Date.now(); fn(); schedule(); } };
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  events.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
  document.addEventListener('visibilitychange', onVisible);
  schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    events.forEach((e) => window.removeEventListener(e, onInput));
    document.removeEventListener('visibilitychange', onVisible);
  };
}
