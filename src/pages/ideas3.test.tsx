import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import { copyDay, nowOrNext } from '../lib/timetable';
import { StudyRooms } from '../components/StudyRooms';
import FindPage from './FindPage';
import StudyPage from './StudyPage';

const social = { connected: [{ id: 'c', requester_id: 'me', receiver_id: 'p1' }], people: { p1: { id: 'p1', full_name: 'Diya', avatar_url: null } }, relation: () => ({ kind: 'none' }) };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: null }) }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
const show = (ui: React.ReactNode, at = '/') => render(<MotionProvider><MemoryRouter initialEntries={[at]}><ToastProvider>{ui}</ToastProvider></MemoryRouter></MotionProvider>);
const slot = (day: number, start: number, end: number) => ({ day, start, end });

describe('I-26 now or next class', () => {
  const mon10 = new Date(2024, 0, 1, 10, 0);
  it('says the running one, else the next today, else nothing', () => {
    expect(nowOrNext([slot(0, 540, 660)], mon10)).toEqual({ slot: slot(0, 540, 660), now: true });
    expect(nowOrNext([slot(0, 720, 780), slot(1, 600, 660)], mon10)).toEqual({ slot: slot(0, 720, 780), now: false });
    expect(nowOrNext([slot(0, 480, 540)], mon10)).toBeNull();
  });
});

describe('I-27 copy a day', () => {
  it('skips overlaps and respects the limit', () => {
    expect(copyDay([slot(0, 540, 600), slot(0, 660, 720), slot(1, 570, 630)], 0, 1)).toEqual([slot(0, 540, 600), slot(0, 660, 720), slot(1, 570, 630), slot(1, 660, 720)]);
    expect(copyDay(Array.from({ length: 40 }, () => slot(0, 540, 600)), 0, 1)).toHaveLength(40);
  });
});

describe('I-28 room search', () => {
  it('appears from 6 rooms and says when nothing matches', async () => {
    vi.spyOn(api.study, 'rooms').mockResolvedValue(Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, name: `Room ${i}`, subject: i === 2 ? 'Maths' : '', host_id: 'h', host_name: 'H', host_avatar: null, focus_min: 25, break_min: 5, started_at: new Date().toISOString(), member_count: 1, is_host: false, is_member: false })) as never);
    show(<StudyRooms />);
    const box = await screen.findByRole('searchbox');
    fireEvent.change(box, { target: { value: 'math' } });
    expect(screen.getAllByTestId('room-card')).toHaveLength(1);
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText('No room matches')).toBeTruthy();
  });
});

describe('I-29 Escape on Find', () => {
  it('empties the box', () => {
    vi.spyOn(api.profiles, 'search').mockResolvedValue([]);
    show(<FindPage />);
    const box = screen.getByRole('searchbox') as HTMLInputElement;
    fireEvent.change(box, { target: { value: 'abc' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(box.value).toBe('');
  });
});

describe('I-30 free slot from a profile', () => {
  it('opens the timetable tab and looks up that connection', async () => {
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: true, slots: [] });
    const overlap = vi.spyOn(api.timetable, 'overlap').mockResolvedValue([]);
    show(<StudyPage />, '/study?with=p1');
    await waitFor(() => expect(overlap).toHaveBeenCalledWith('p1'));
    expect(overlap).toHaveBeenCalledTimes(1);
  });
});
