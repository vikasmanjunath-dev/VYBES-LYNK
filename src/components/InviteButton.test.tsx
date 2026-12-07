import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { InviteButton } from './InviteButton';

afterEach(() => vi.unstubAllGlobals());

describe('InviteButton', () => {
  it('shares the sign-up address with nothing that identifies the sender', () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, share });
    render(<ToastProvider><InviteButton /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Invite a classmate' }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `${window.location.origin}/signup` }));
  });
});
