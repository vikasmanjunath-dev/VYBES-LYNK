import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { VerificationQueue } from './VerificationQueue';

const row = { id: 'v1', user_id: 'u1', full_name: 'Ravi', method: 'no_usn', note: '', created_at: new Date().toISOString(), status: 'pending', has_photo: false };

afterEach(() => vi.restoreAllMocks());

describe('VerificationQueue', () => {
  it('really refreshes when another moderator already decided', async () => {
    const list = vi.spyOn(api.verification, 'adminRequests').mockResolvedValue([row as never]);
    vi.spyOn(api.verification, 'adminStats').mockResolvedValue(null as never);
    vi.spyOn(api.verification, 'adminDecide').mockRejectedValue(new ApiError('invalid_transition'));
    render(<MotionProvider><MemoryRouter><ToastProvider><VerificationQueue toggle={null} /></ToastProvider></MemoryRouter></MotionProvider>);
    const approve = await screen.findByRole('button', { name: /^(approve|verify)/i });
    list.mockResolvedValue([]);
    fireEvent.click(approve);
    expect(await screen.findByText('That request was already updated. Refreshing...')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByText('Ravi')).toBeNull());
  });

  it('sends the typed reason when refusing, and no reason when approving', async () => {
    vi.spyOn(api.verification, 'adminRequests').mockResolvedValue([row as never]);
    vi.spyOn(api.verification, 'adminStats').mockResolvedValue(null as never);
    const decide = vi.spyOn(api.verification, 'adminDecide').mockResolvedValue();
    render(<MotionProvider><MemoryRouter><ToastProvider><VerificationQueue toggle={null} /></ToastProvider></MemoryRouter></MotionProvider>);
    fireEvent.change(await screen.findByLabelText(/reason shown if not approved/i), { target: { value: '  Photo is blurry  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Not approved' }));
    await vi.waitFor(() => expect(decide).toHaveBeenLastCalledWith('v1', false, 'Photo is blurry'));
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Verify' }).hasAttribute('disabled')).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await vi.waitFor(() => expect(decide).toHaveBeenLastCalledWith('v1', true, undefined));
  });
});
