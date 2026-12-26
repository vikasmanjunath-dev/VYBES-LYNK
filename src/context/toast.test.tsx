import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MotionProvider } from '../lib/motion';
import { ToastProvider, useToast } from './ToastContext';

function Fire() {
  const { toast } = useToast();
  return <button onClick={() => toast({ title: 'Saved' })}>go</button>;
}

describe('toast holding', () => {
  afterEach(() => vi.useRealTimers());
  it('stays while a pointer rests on it and leaves after it moves away', async () => {
    vi.useFakeTimers();
    render(<MotionProvider><ToastProvider><Fire /></ToastProvider></MotionProvider>);
    fireEvent.click(screen.getByText('go'));
    fireEvent.pointerEnter(screen.getByTestId('toast'));
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(screen.getByTestId('toast')).toBeInTheDocument();
    fireEvent.pointerLeave(screen.getByTestId('toast'));
    act(() => { vi.advanceTimersByTime(5000); });
    vi.useRealTimers();   // the exit animation runs on real frames
    await waitFor(() => expect(screen.queryByTestId('toast')).not.toBeInTheDocument(), { timeout: 8000 });
  }, 15_000);
});
