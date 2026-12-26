import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { api } from '../lib/api';
import { resetLangCache } from '../lib/i18n';
import { MOD } from '../lib/i18nMod';
import { MotionProvider } from '../lib/motion';
import AdminPage from './AdminPage';

afterEach(() => { localStorage.removeItem('vl-lang'); resetLangCache(); vi.restoreAllMocks(); });

describe('moderator screens in Hindi', () => {
  it('shows headings, tabs and empty states in Hindi', async () => {
    localStorage.setItem('vl-lang', 'hi');
    resetLangCache();
    vi.spyOn(api.moderation, 'reports').mockResolvedValue([]);
    vi.spyOn(api.appeals, 'adminList').mockResolvedValue([]);
    render(<MotionProvider><MemoryRouter><ToastProvider><AdminPage /></ToastProvider></MemoryRouter></MotionProvider>);
    expect(await screen.findByRole('heading', { name: 'मॉडरेशन' })).toBeInTheDocument();
    expect(await screen.findByText('कोई रिपोर्ट नहीं (खुली)।')).toBeInTheDocument();
    fireEvent.click(screen.getByText('अपील'));
    expect(await screen.findByText('इस सूची में कोई अपील नहीं।')).toBeInTheDocument();
  });
  it('every translation keeps the English placeholders', () => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [key, [en, hi, kn]] of Object.entries(MOD)) expect([key, holes(hi), holes(kn)]).toEqual([key, holes(en), holes(en)]);
  });
});
