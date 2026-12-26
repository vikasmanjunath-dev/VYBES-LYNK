import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { ApiError } from '../lib/errors';
import { MotionProvider } from '../lib/motion';
import InboxPage from './InboxPage';

const gu = { groups: [], reload: vi.fn(), loading: false, error: null as string | null };
const social = { incoming: [], people: {}, unread: {}, respond: vi.fn(), reload: vi.fn(), loading: false, error: null as string | null };
vi.mock('../context/SocialContext', () => ({ useSocial: () => social }));
vi.mock('../hooks/useGroupUnread', () => ({ useGroupUnread: () => gu }));
vi.mock('../components/layout/Page', () => ({ Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const show = () => render(<MotionProvider><MemoryRouter><ToastProvider><InboxPage /></ToastProvider></MemoryRouter></MotionProvider>);
const quiet = () => {
  vi.spyOn(api.events, 'list').mockResolvedValue([]);
  vi.spyOn(api.verification, 'mine').mockResolvedValue({ verification: 'verified' } as never);
};
afterEach(() => { vi.restoreAllMocks(); social.loading = false; social.error = null; gu.error = null; });

describe('InboxPage', () => {
  it('says all clear once everything has loaded, with one link to act on', async () => {
    quiet(); show();
    expect(await screen.findByRole('link', { name: 'Find people' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Find people' })).toBeNull();
  });
  it('does not say all clear when group chats could not be checked', async () => {
    quiet(); gu.error = 'Group chats failed'; show();
    expect(await screen.findByText('Group chats failed')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Find people' })).toBeNull();
  });
  it('does not say all clear while requests are still loading', async () => {
    quiet(); social.loading = true; show();
    await Promise.resolve();
    expect(screen.queryByRole('link', { name: 'Find people' })).toBeNull();
  });
  it('shows the failure instead of all clear', async () => {
    quiet(); vi.spyOn(api.events, 'list').mockRejectedValue(new ApiError('forbidden'));
    show();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Find people' })).toBeNull();
  });
});
