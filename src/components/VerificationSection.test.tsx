import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { VerificationSection } from './VerificationSection';

// US-ACC-2: a student who joined without a USN is asked to add it later, from Profile.
const mine = (has_usn: boolean) => ({ verification: 'none' as const, has_usn, request: null, typical_hours: null });
const show = () => render(<MotionProvider><MemoryRouter><ToastProvider><VerificationSection /></ToastProvider></MemoryRouter></MotionProvider>);
const type = (value: string) => fireEvent.change(screen.getByLabelText('USN'), { target: { value } });
const save = () => fireEvent.submit(screen.getByRole('form', { name: 'Add your USN' }));

afterEach(() => vi.restoreAllMocks());

describe('add your USN later (US-ACC-2)', () => {
  it('asks only when there is no USN', async () => {
    const spy = vi.spyOn(api.verification, 'mine').mockResolvedValue(mine(true));
    const first = show();
    await screen.findByTestId('unverified-card');
    expect(screen.queryByRole('form', { name: 'Add your USN' })).toBeNull();
    first.unmount();
    spy.mockResolvedValue(mine(false));
    show();
    expect(await screen.findByRole('form', { name: 'Add your USN' })).toBeTruthy();
  });

  it('does not send a malformed USN', async () => {
    vi.spyOn(api.verification, 'mine').mockResolvedValue(mine(false));
    const set = vi.spyOn(api.verification, 'setUsn').mockResolvedValue();
    show();
    await screen.findByLabelText('USN');
    type('BAD'); save();
    expect(screen.getByLabelText('USN').getAttribute('aria-invalid')).toBe('true');
    expect(set).not.toHaveBeenCalled();
  });

  it('saves a good USN, says so, and drops the prompt', async () => {
    const get = vi.spyOn(api.verification, 'mine').mockResolvedValue(mine(false));
    const set = vi.spyOn(api.verification, 'setUsn').mockImplementation(async () => { get.mockResolvedValue(mine(true)); });
    show();
    await screen.findByLabelText('USN');
    type('1DT24CS101'); save();
    expect(await screen.findByText('USN saved')).toBeTruthy();
    expect(set).toHaveBeenCalledWith('1DT24CS101');
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add your USN' })).toBeNull());
  });

  it('keeps the form when the server says the USN is taken', async () => {
    vi.spyOn(api.verification, 'mine').mockResolvedValue(mine(false));
    vi.spyOn(api.verification, 'setUsn').mockRejectedValue(new ApiError('usn_taken'));
    show();
    await screen.findByLabelText('USN');
    type('1DT24CS101'); save();
    expect(await screen.findByText('That USN is already registered.')).toBeTruthy();
    expect(screen.getByRole('form', { name: 'Add your USN' })).toBeTruthy();
  });

  it('does not keep asking for "no USN" help once the USN is added', async () => {
    const get = vi.spyOn(api.verification, 'mine').mockResolvedValue(mine(false));
    vi.spyOn(api.verification, 'setUsn').mockImplementation(async () => { get.mockResolvedValue(mine(true)); });
    const ask = vi.spyOn(api.verification, 'request').mockResolvedValue();
    show();
    await screen.findByLabelText('USN');
    type('1DT24CS101'); save();
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Add your USN' })).toBeNull());
    fireEvent.submit(screen.getByRole('form', { name: /moderator/i }));
    await waitFor(() => expect(ask).toHaveBeenCalled());
    expect(ask.mock.calls[0]![0]).not.toBe('no_usn');
  });

  it.each([['Photo is blurry', 'approved: Photo is blurry. You can send another.'], ['Is it you?', 'approved: Is it you? You can send another.'], [null, 'approved. You can send another.']])(
    'reads as sentences after a refusal with reason %s', async (decision_note, expected) => {
      vi.spyOn(api.verification, 'mine').mockResolvedValue({ ...mine(true), request: { id: 'r', method: 'other', status: 'rejected', created_at: new Date().toISOString(), decision_note } });
      show();
      expect((await screen.findByText(/Your last request was not/)).textContent).toContain(expected);
    });
});
