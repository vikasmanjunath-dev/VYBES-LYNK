import { describe, expect, it, vi } from 'vitest';
import { restoreScroll, saveScroll } from './scrollMemory';

describe('scrollMemory', () => {
  it('waits for the content to grow, then returns to the saved spot', () => {
    vi.useFakeTimers();
    saveScroll('a', 300);
    const el = { scrollTop: 0, scrollHeight: 100, clientHeight: 100 };
    restoreScroll(el, 'a');
    expect(el.scrollTop).toBe(0);
    el.scrollHeight = 1000;
    vi.advanceTimersByTime(100);
    expect(el.scrollTop).toBe(300);
    vi.useRealTimers();
  });
  it('takes its wheel and touch listeners off again when cancelled', () => {
    const on = new Set<string>();
    const el = { scrollTop: 0, scrollHeight: 100, clientHeight: 100,
      addEventListener: (t: string) => { on.add(t); }, removeEventListener: (t: string) => { on.delete(t); } };
    restoreScroll(el as never, 'never')();
    expect([...on]).toEqual([]);
  });
  it('does nothing for an unknown page', () => {
    const el = { scrollTop: 5, scrollHeight: 1000, clientHeight: 100 };
    restoreScroll(el, 'never');
    expect(el.scrollTop).toBe(5);
  });
});
