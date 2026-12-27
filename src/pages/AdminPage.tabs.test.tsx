import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import AdminPage from './AdminPage';

afterEach(() => vi.restoreAllMocks());

describe('moderation tabs', () => {
  it('switching tabs does not leave the previous tab\'s reports listed with the new tab\'s actions', async () => {
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([]);
    vi.spyOn(api.moderation, 'circleReports').mockResolvedValue([{ id: 'c1', circle_name: 'Chess', owner_name: 'Ravi', member_count: 2, reporter_name: 'Meena', reason: 'rude', created_at: new Date().toISOString(), status: 'open', action: null, admin_note: null, circle_status: 'active', distinct_reporters: 1 }] as never);
    vi.spyOn(api.moderation, 'eventReports').mockReturnValue(new Promise(() => {}));
    render(<MotionProvider><MemoryRouter><ToastProvider><AdminPage /></ToastProvider></MemoryRouter></MotionProvider>);
    fireEvent.click(screen.getByText('Circles'));
    await screen.findByRole('button', { name: 'Hide circle Chess' });
    fireEvent.click(screen.getByText('Events'));
    expect(screen.queryByText('Chess')).toBeNull();
  });
});
