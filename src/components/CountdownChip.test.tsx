import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CountdownChip } from './CountdownChip';

afterEach(() => vi.useRealTimers());

describe('CountdownChip', () => {
  it('counts down while the page stays open and disappears once started', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-15T10:00:00Z') });
    const { container } = render(<CountdownChip at="2026-12-15T10:02:30Z" />);
    const first = container.textContent;
    expect(first).not.toBe('');
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(container.textContent).not.toBe(first);
    act(() => { vi.advanceTimersByTime(120_000); });
    expect(container.textContent).toBe('');
  });
  it('uses one timer for any number of chips and stops it when they are gone', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-15T10:00:00Z') });
    const { unmount } = render(<>{[1, 2, 3].map((n) => <CountdownChip key={n} at="2026-12-15T11:00:00Z" />)}</>);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
