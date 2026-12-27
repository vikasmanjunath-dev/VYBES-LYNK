import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { MotionProvider } from '../lib/motion';
import { TimetablePanel } from './TimetablePanel';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me' }) }));
const conn = (id: string) => ({ id: `c-${id}`, requester_id: 'me', receiver_id: id, status: 'accepted' });
const person = (id: string, full_name: string) => ({ id, full_name, avatar_url: null });
vi.mock('../context/SocialContext', () => ({ useSocial: () => ({ connected: [conn('a'), conn('b')], people: { a: person('a', 'Asha'), b: person('b', 'Bharat') } }) }));
afterEach(() => vi.restoreAllMocks());

describe('free together', () => {
  it('a slow earlier answer is not shown under the person tapped later', async () => {
    vi.spyOn(api.timetable, 'get').mockResolvedValue({ slots: [], share: true });
    const answer: Record<string, (w: unknown) => void> = {};
    vi.spyOn(api.timetable, 'overlap').mockImplementation((id: string) => new Promise((r) => { answer[id] = r as never; }));
    render(<MotionProvider><ToastProvider><TimetablePanel /></ToastProvider></MotionProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /Asha/ }));
    fireEvent.click(screen.getByRole('button', { name: /Bharat/ }));
    await act(async () => { answer.b!([{ day: 1, start: 600, end: 660 }]); });
    const shown = screen.getByTestId('overlap-result').textContent;
    expect(shown).toContain('Bharat');
    await act(async () => { answer.a!([]); });
    expect(screen.getByTestId('overlap-result').textContent).toBe(shown);
  });
});
