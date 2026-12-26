import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import { AppealsQueue } from './AppealsQueue';

const row = { id: 'a1', user_id: 'u1', user_name: 'Ravi', message: 'Please look again', status: 'pending' as const,
  created_at: new Date().toISOString(), sanction: 'suspended' as const, sanction_note: null, decision_note: null };
const show = () => render(<MotionProvider><MemoryRouter><ToastProvider><AppealsQueue toggle={null} /></ToastProvider></MemoryRouter></MotionProvider>);
const keep = async () => fireEvent.click(await screen.findByRole('button', { name: 'Keep it' }));

afterEach(() => vi.restoreAllMocks());

describe('AppealsQueue', () => {
  it('sends the typed note with the decision, and none when empty', async () => {
    vi.spyOn(api.appeals, 'adminList').mockResolvedValue([row]);
    const decide = vi.spyOn(api.appeals, 'adminDecide').mockResolvedValue();
    show();
    await keep();
    await waitFor(() => expect(decide).toHaveBeenLastCalledWith('a1', false, undefined));
    fireEvent.change(screen.getByLabelText(/note to the student/i), { target: { value: '  Seen twice.  ' } });
    await keep();
    await waitFor(() => expect(decide).toHaveBeenLastCalledWith('a1', false, 'Seen twice.'));
  });

  it('says so and refreshes when someone else already decided', async () => {
    const list = vi.spyOn(api.appeals, 'adminList').mockResolvedValue([row]);
    vi.spyOn(api.appeals, 'adminDecide').mockRejectedValue(new ApiError('invalid_request'));
    show();
    await screen.findByRole('button', { name: 'Keep it' });
    list.mockResolvedValue([]);
    await keep();
    expect(await screen.findByText('This appeal was already decided.')).toBeTruthy();
    expect(await screen.findByText('No appeals in this list.')).toBeTruthy();
  });
});
