import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import type { CampusEvent } from '../lib/types';
import EventsPage from './EventsPage';

afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });

describe('EventsPage filters', () => {
  it('still offers the next page when a filter hides every loaded event', async () => {
    const full = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, capacity: 1, going_count: 1, my_rsvp: null }) as unknown as CampusEvent);
    vi.spyOn(api.events, 'list').mockResolvedValue(full);
    sessionStorage.setItem('vl-ss:filter:events:space', 'true');
    render(<MotionProvider><MemoryRouter><ToastProvider><EventsPage /></ToastProvider></MemoryRouter></MotionProvider>);
    expect(await screen.findByRole('button', { name: 'Show more' })).toBeTruthy();
    expect(screen.queryByTestId('event-list')).toBeNull();
    expect(screen.getByTestId('partial-note').textContent).toContain('first 20');
  });
  it('"Has space" leaves out cancelled and ended events', async () => {
    const event = (id: string, phase: string) => ({ id, title: id, phase, capacity: 5, going_count: 1, my_rsvp: null, category: 'tech', starts_at: '2027-01-10T10:00:00Z', ends_at: null, venue: '', is_mine: false, friends_going: 0, friend_names: [] }) as unknown as CampusEvent;
    vi.spyOn(api.events, 'list').mockResolvedValue([event('open', 'upcoming'), event('off', 'cancelled'), event('over', 'ended')]);
    sessionStorage.setItem('vl-ss:filter:events:space', 'true');
    render(<MotionProvider><MemoryRouter><ToastProvider><EventsPage /></ToastProvider></MemoryRouter></MotionProvider>);
    expect((await screen.findAllByTestId('event-card')).map((c) => c.querySelector('a')!.textContent)).toEqual(['open']);
    expect(screen.queryByTestId('partial-note')).toBeNull();
  });
});
