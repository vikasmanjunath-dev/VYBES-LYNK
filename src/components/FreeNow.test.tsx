import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { readSession, writeSession } from '../lib/sessionState';
import { isString } from '../hooks/useSessionState';
import { FreeNow } from './FreeNow';

const people = [{ id: 'a', name: 'Asha' }, { id: 'b', name: 'Bala' }];
const show = () => render(<MemoryRouter><FreeNow people={people} /></MemoryRouter>);

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); sessionStorage.clear(); });
const monday = () => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 21, 12, 0)); };

describe('FreeNow', () => {
  it('lists only who is free now and can be asked, and prefills an opener', async () => {
    monday();
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: true, slots: [{ day: 0, start: 540, end: 600 }] });
    vi.spyOn(api.timetable, 'overlap').mockImplementation(async (id) => { if (id === 'b') throw new Error('unavailable'); return [{ day: 0, start: 600, end: 780 }]; });
    show();
    const say = await screen.findByRole('link', { name: /Asha/ });
    expect(screen.queryByText('Bala')).not.toBeInTheDocument();
    say.click();
    expect(readSession('draft:chat:a', '', isString)).toContain('1:00 PM');
  });
  it('asks nothing when the viewer has no timetable', async () => {
    monday();
    const get = vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: false, slots: [] });
    const overlap = vi.spyOn(api.timetable, 'overlap');
    show();
    await vi.waitFor(() => expect(get).toHaveBeenCalled());
    expect(overlap).not.toHaveBeenCalled();
    expect(screen.queryByTestId('free-now')).not.toBeInTheDocument();
  });
  it('drops a person whose free time ran out while the screen stayed open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 21, 12, 0));
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: true, slots: [{ day: 0, start: 540, end: 600 }] });
    vi.spyOn(api.timetable, 'overlap').mockResolvedValue([{ day: 0, start: 600, end: 750 }]);
    show();
    await screen.findByRole('link', { name: /Asha/ });
    await act(async () => { await vi.advanceTimersByTimeAsync(15 * 60_000); });
    expect(screen.queryByTestId('free-now')).not.toBeInTheDocument();
  });
  it('starts asking when campus hours begin on an open screen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 21, 7, 58));
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: true, slots: [{ day: 0, start: 540, end: 600 }] });
    vi.spyOn(api.timetable, 'overlap').mockResolvedValue([{ day: 0, start: 480, end: 540 }]);
    show();
    await act(async () => { await vi.advanceTimersByTimeAsync(3 * 60_000); });
    expect(await screen.findAllByRole('link', { name: /Say hi to/ })).toHaveLength(2);
  });
  it('refreshes its own untouched opener but never text the student typed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 21, 12, 0));
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ share: true, slots: [{ day: 0, start: 540, end: 600 }] });
    let end = 750;
    vi.spyOn(api.timetable, 'overlap').mockImplementation(async () => [{ day: 0, start: 600, end }]);
    const first = show();
    (await screen.findByRole('link', { name: /Asha/ })).click();
    first.unmount();
    end = 900;
    const second = show();
    (await screen.findByRole('link', { name: /Asha/ })).click();
    expect(readSession('draft:chat:a', '', isString)).toContain('3:00 PM');
    second.unmount();
    writeSession('draft:chat:a', 'my own words', () => false);
    show();
    (await screen.findByRole('link', { name: /Asha/ })).click();
    expect(readSession('draft:chat:a', '', isString)).toBe('my own words');
  });
});

