import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MotionProvider } from '../lib/motion';

const h = vi.hoisted(() => ({ open: vi.fn(async () => {}), signIn: vi.fn(async () => {}) }));
vi.mock('../lib/native', () => ({ isNative: true, appOrigin: () => 'https://site.example' }));
vi.mock('@capacitor/browser', () => ({ Browser: { open: h.open } }));
vi.mock('../lib/api', () => ({ isDemo: false, api: { auth: { signInWithGoogle: h.signIn } } }));

import { AUTH_ERROR_EVENT } from '../lib/authEvents';
import { ApiError } from '../lib/errors';
import { GoogleButton } from './GoogleButton';
import { LegalLink } from './LegalLink';

beforeEach(() => vi.clearAllMocks());

describe('inside the Android app', () => {
  it('Terms opens over the form instead of replacing it', async () => {
    render(<MemoryRouter><LegalLink to="/terms">Terms</LegalLink></MemoryRouter>);
    expect(fireEvent.click(screen.getByRole('link', { name: 'Terms' }))).toBe(false);   // default prevented
    await waitFor(() => expect(h.open).toHaveBeenCalledWith({ url: 'https://site.example/terms' }));
  });
  it('the Google button is usable again once the browser has opened, and a refused sign-in is shown', async () => {
    const onError = vi.fn();
    render(<MotionProvider><GoogleButton label="Google" onError={onError} /></MotionProvider>);
    const button = screen.getByRole('button', { name: 'Google' });
    await act(async () => { fireEvent.click(button); });
    expect(button).toBeEnabled();
    act(() => { window.dispatchEvent(new CustomEvent(AUTH_ERROR_EVENT, { detail: new ApiError('email_domain_not_allowed') })); });
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/college/i));
  });
});
