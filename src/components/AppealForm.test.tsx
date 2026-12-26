import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { AppealForm } from './AppealForm';

const show = () => render(<MotionProvider><ToastProvider><AppealForm /></ToastProvider></MotionProvider>);
const send = async () => {
  fireEvent.change(await screen.findByLabelText(/think this is a mistake/i), { target: { value: 'Please look at this again.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
};
const none = () => vi.spyOn(api.appeals, 'mine').mockResolvedValue(null);
const past = (status: 'pending' | 'upheld', decision_note: string | null = null) => ({ status, decision_note, created_at: new Date().toISOString() });

afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });

describe('AppealForm', () => {
  it('hides the form while an appeal is waiting', async () => {
    vi.spyOn(api.appeals, 'mine').mockResolvedValue(past('pending'));
    show();
    expect(await screen.findByTestId('appeal-pending')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send appeal' })).toBeNull();
  });

  it('shows the moderator note on an upheld appeal, literally', async () => {
    vi.spyOn(api.appeals, 'mine').mockResolvedValue(past('upheld', 'Cost $& more'));
    show();
    expect(await screen.findByText(/Note: Cost \$& more/)).toBeTruthy();
  });

  it('says the weekly limit is weekly', async () => {
    none();
    vi.spyOn(api.appeals, 'submit').mockRejectedValue(new ApiError('rate_limited'));
    show(); await send();
    expect(await screen.findByText('You can send 2 appeals a week. Please try again later.')).toBeTruthy();
  });

  it('explains a stale form and reloads it', async () => {
    const get = none();
    vi.spyOn(api.appeals, 'submit').mockRejectedValue(new ApiError('invalid_request'));
    show(); await screen.findByRole('button', { name: 'Send appeal' });
    get.mockResolvedValue(past('pending'));
    await send();
    expect(await screen.findByText('This appeal cannot be sent. You may already have one waiting.')).toBeTruthy();
    expect(await screen.findByTestId('appeal-pending')).toBeTruthy();
  });

  it('keeps what was typed across a remount and forgets it once sent', async () => {
    none();
    vi.spyOn(api.appeals, 'submit').mockResolvedValue(undefined as never);
    const first = show();
    const box = () => screen.findByLabelText(/think this is a mistake/i) as Promise<HTMLTextAreaElement>;
    fireEvent.change(await box(), { target: { value: 'Please look at this again.' } });
    first.unmount();
    show();
    expect((await box()).value).toBe('Please look at this again.');
    fireEvent.click(screen.getByRole('button', { name: 'Send appeal' }));
    await vi.waitFor(() => expect(sessionStorage.getItem('vl-ss:draft:appeal')).toBeNull());
  });
});
