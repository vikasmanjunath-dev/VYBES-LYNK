import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { Gate } from './Gate';

const auth = vi.hoisted(() => ({ change: (_id: string | null, _ev: string) => {} }));
vi.mock('../lib/api', () => ({
  api: {
    auth: {
      getUserId: () => Promise.resolve('a'),
      needsOnboarding: () => Promise.resolve(false),
      onChange: (cb: typeof auth.change) => { auth.change = cb; return () => {}; },
    },
    // only the first account's profile ever arrives, so the second one's screen shows what is left over
    profiles: { getMine: vi.fn().mockResolvedValueOnce({ id: 'a', full_name: 'Asha' }).mockReturnValue(new Promise(() => {})) },
  },
}));

function Screen() {
  const { profile, userId } = useAuth();
  const [openedFor] = useState(userId);
  return <p>screen of {openedFor}, profile {profile?.full_name ?? 'none'}</p>;
}

describe('Gate', () => {
  it('rebuilds the screen and drops the old profile when another account signs in', async () => {
    render(<MemoryRouter><AuthProvider><Gate need="in"><Screen /></Gate></AuthProvider></MemoryRouter>);
    expect(await screen.findByText('screen of a, profile Asha')).toBeInTheDocument();
    act(() => auth.change('b', 'SIGNED_IN'));
    expect(await screen.findByText('screen of b, profile none')).toBeInTheDocument();
  });
});
