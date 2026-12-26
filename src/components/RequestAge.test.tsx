import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestAge } from './RequestAge';

const NOW = Date.parse('2026-12-21T12:00:00Z');
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());
const iso = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe('RequestAge', () => {
  it('renders nothing under a day or for an unreadable time', () => {
    const { container, rerender } = render(<RequestAge sentAt={iso(23)} />);
    expect(container.textContent).toBe('');
    rerender(<RequestAge sentAt="nope" />);
    expect(container.textContent).toBe('');
  });
  it('shows whole days in a <time> element carrying the sent time', () => {
    render(<RequestAge sentAt={iso(50)} />);
    const el = screen.getByTestId('request-age');
    expect(el.tagName).toBe('TIME');
    expect(el.getAttribute('datetime')).toBe(iso(50));
    expect(el.textContent).toBe('Waiting 2d for your answer');
  });
  it('updates on a page left open when the day boundary passes', () => {
    render(<RequestAge sentAt={iso(23.99)} />);
    expect(screen.queryByTestId('request-age')).toBeNull();
    act(() => { vi.advanceTimersByTime(2 * 60_000); });
    expect(screen.getByTestId('request-age').textContent).toBe('Waiting 1d for your answer');
  });
  it('stops its timer on unmount', () => {
    const { unmount } = render(<RequestAge sentAt={iso(50)} />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
