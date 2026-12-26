import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import AdminPage from './AdminPage';

vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => { vi.restoreAllMocks(); });

const report = { id: 'r1', reason: 'see photo', created_at: new Date().toISOString(), status: 'open', action: null, admin_note: null, reporter_id: 'a', reporter_name: 'A', reported_id: 'b', reported_name: 'B', reported_avatar: null, reported_report_count: 1, reported_state: 'active', category: 'other', distinct_reporters: 1 };

describe('moderator queue: reported photos', () => {
  it('warns when the photos cannot be checked, and offers them after a retry', async () => {
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([report] as never);
    const photos = vi.spyOn(api.moderation, 'reportPhotos').mockRejectedValue(new ApiError('unavailable'));
    render(<MotionProvider><MemoryRouter><ToastProvider><AdminPage /></ToastProvider></MemoryRouter></MotionProvider>);
    expect(await screen.findByText(/Reported photos could not be checked/)).toBeInTheDocument();
    photos.mockResolvedValue([{ report_id: 'r1', path: 'p', note: null }]);
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    expect(await screen.findByRole('button', { name: 'Show reported photo' })).toBeInTheDocument();
    expect(screen.queryByText(/could not be checked/)).toBeNull();
  });
  it('says why a photo is missing once the 90-day hold has passed', async () => {
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([report] as never);
    vi.spyOn(api.moderation, 'reportPhotos').mockResolvedValue([{ report_id: 'r1', path: null, note: 'the words' }]);
    render(<MotionProvider><MemoryRouter><ToastProvider><AdminPage /></ToastProvider></MemoryRouter></MotionProvider>);
    expect(await screen.findByText(/no longer viewable.*90 days/)).toBeInTheDocument();
    expect(screen.getByText('the words')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reported photo/i })).toBeNull();
  });
  it('asks for photos again when the list is reloaded, even with the same reports', async () => {
    vi.spyOn(api.moderation, 'reports').mockImplementation(async () => [{ ...report }] as never);
    const photos = vi.spyOn(api.moderation, 'reportPhotos').mockResolvedValue([{ report_id: 'r1', path: 'p', note: null }]);
    render(<MotionProvider><MemoryRouter><ToastProvider><AdminPage /></ToastProvider></MemoryRouter></MotionProvider>);
    await screen.findByRole('button', { name: 'Show reported photo' });
    photos.mockResolvedValue([{ report_id: 'r1', path: 'p', note: null }, { report_id: 'r1', path: 'q', note: 'another one' }]);
    fireEvent.click(screen.getByRole('radio', { name: 'Actioned' }));
    expect(await screen.findByRole('button', { name: 'Show 2 reported photos' })).toBeInTheDocument();
  });
});
