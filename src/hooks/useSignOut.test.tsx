import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { useSignOut } from './useSignOut';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ signOut: () => Promise.reject(new Error('offline')) }) }));

function Probe() {
  const out = useSignOut();
  return <button type="button" onClick={out}>Log out</button>;
}

describe('useSignOut', () => {
  it('shows a message when logging out fails', async () => {
    render(<ToastProvider><Probe /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByText(/something went wrong|offline|connection/i)).toBeTruthy();
  });
});
