import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { badgeText } from '../lib/badgeText';
import { isTodayOrLive } from '../lib/eventWeek';
import { phaseBadge } from '../lib/events';
import { MotionProvider } from '../lib/motion';
import MapPage from './MapPage';

let pins: unknown[] = [];
const social = { connectedIds: new Set(['p9']), requestedIds: new Set<string>() };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../context/PresenceContext', () => ({ usePresence: () => ({ status: 'off', ghost: false, live: false, ready: true, liveUntil: null, myPos: null }) }));
vi.mock('../hooks/useLivePins', () => ({ useLivePins: () => ({ pins, error: null, loading: false, reload }) }));
const reload = vi.fn();
vi.mock('../components/map/CampusMap', () => ({ CampusMap: () => null }));
afterEach(() => vi.restoreAllMocks());

const show = () => render(<MotionProvider><MemoryRouter><ToastProvider><MapPage /></ToastProvider></MemoryRouter></MotionProvider>);
const list = () => within(screen.getByTestId('people-list'));

describe('I-19 I-20 I-21 map people', () => {
  it('puts connections first, filters to them and searches names from 9 people', async () => {
    pins = Array.from({ length: 10 }, (_, i) => ({ id: i === 0 ? 'me' : `p${i}`, full_name: `Person ${i}`, branch: 'CSE', year: 2, vibes: [], lat: 0, lng: 0, avatar_url: null }));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Map layers' }));
    fireEvent.click(screen.getByRole('button', { name: /people list|list of people|people/i }));
    expect(list().getAllByRole('listitem')[0]!.textContent).toContain('Person 9');
    expect(list().getAllByRole('listitem')[0]!.textContent).toContain('Connected');
    fireEvent.change(list().getByRole('searchbox'), { target: { value: 'son 3' } });
    expect(list().getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show filters' }));
    fireEvent.click(screen.getByRole('button', { name: 'My connections' }));
    expect(screen.getByTestId('map-count').textContent).toContain('1');
    expect(list().queryByRole('searchbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Clear/ }));
    expect(list().getByRole('searchbox')).toBeTruthy();
  });
});

describe('I-22 today', () => {
  const now = new Date('2027-01-10T12:00:00+05:30').getTime();
  it('keeps events that start today or are live', () => {
    expect(isTodayOrLive({ starts_at: '2027-01-10T18:00:00+05:30', phase: 'upcoming' }, now)).toBe(true);
    expect(isTodayOrLive({ starts_at: '2027-01-09T18:00:00+05:30', phase: 'live' }, now)).toBe(true);
    expect(isTodayOrLive({ starts_at: '2027-01-11T09:00:00+05:30', phase: 'upcoming' }, now)).toBe(false);
  });
});

describe('I-24 waitlist word', () => {
  it('says Waitlisted', () => {
    const badge = phaseBadge({ phase: 'upcoming', is_mine: false, my_rsvp: 'waitlist' });
    expect(badgeText(badge!, (k) => k)).toBe('bg.waitlisted');
  });
});
