import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { AppealForm } from './AppealForm';
import { HostCheckIn } from './EventCheckIn';
import { PendingConfessions } from './FeedAdmin';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me' }) }));
const show = (ui: React.ReactElement) => render(<MotionProvider><MemoryRouter><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const down = () => new ApiError('unknown');
const retry = () => fireEvent.click(screen.getByRole('button', { name: /try again/i }));
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); });

describe('a failed load is never shown as an empty answer', () => {
  it('confession queue', async () => {
    vi.spyOn(api.feed, 'adminPending').mockRejectedValueOnce(down()).mockResolvedValue([]);
    show(<PendingConfessions />);
    await screen.findByRole('alert');
    expect(screen.queryByText(/nothing is waiting|nothing waiting/i)).toBeNull();
    retry();
    await screen.findByText(/nothing (is )?waiting/i);
  });
  it('appeal form: an earlier appeal may exist, so no new form yet', async () => {
    vi.spyOn(api.appeals, 'mine').mockRejectedValueOnce(down()).mockResolvedValue(null);
    show(<AppealForm />);
    await screen.findByRole('alert');
    expect(screen.queryByRole('textbox')).toBeNull();
    retry();
    await screen.findByRole('textbox');
  });
  it('door check-in code', async () => {
    vi.spyOn(api.events, 'checkinCode').mockRejectedValueOnce(down()).mockResolvedValue('ABC123');
    vi.spyOn(api.events, 'stats').mockResolvedValue({ going: 0, checked_in: 0, waitlist: 0, interested: 0, capacity: null } as never);
    const now = new Date().toISOString();
    show(<HostCheckIn event={{ id: 'e', starts_at: now, ends_at: now } as never} />);
    await screen.findByRole('alert');
    retry();
    await screen.findByTestId('checkin-code');
  });
});
