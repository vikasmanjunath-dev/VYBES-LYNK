import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ForYou } from './ForYou';

const auth = vi.hoisted(() => ({ profile: { interests: ['chess'], vibes: [] as string[] } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ userId: 'me', profile: auth.profile }) }));
afterEach(() => { vi.restoreAllMocks(); auth.profile = { interests: ['chess'], vibes: [] }; });

const show = async (throughConnections?: boolean) => {
  vi.spyOn(api.profiles, 'suggestions').mockResolvedValue([]);
  render(<MemoryRouter><ToastProvider><ForYou throughConnections={throughConnections} /></ToastProvider></MemoryRouter>);
  await screen.findByText(throughConnections ? 'No one through your connections yet' : /No suggestions right now|Add interests/);
};

describe('ForYou with nothing to suggest', () => {
  it('offers to invite a classmate', async () => { await show(); expect(screen.getByRole('button', { name: /invite/i })).toBeTruthy(); });
  it('asks for interests first when there are none', async () => {
    auth.profile = { interests: [], vibes: [] };
    await show();
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /invite/i })).toBeNull();
  });
  it('does not offer it in the through-connections view', async () => { await show(true); expect(screen.queryByRole('button', { name: /invite/i })).toBeNull(); });
});
