import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { ShareLink } from './ShareLink';

describe('ShareLink', () => {
  it('copies the address without its query when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    window.history.pushState({}, '', '/events/e1?checkin=SECRET');
    render(<ToastProvider><ShareLink title="Fest" /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Share link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/events/e1`));
  });
});
