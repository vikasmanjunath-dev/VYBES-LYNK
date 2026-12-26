import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { resetLangCache, setLang } from '../lib/i18n';
import { ModeratorCard } from './ModeratorCard';

afterEach(() => vi.restoreAllMocks());

const show = () => render(<MemoryRouter><ModeratorCard /></MemoryRouter>);
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const rows = (...r: object[]) => r as never;
const queues = (people: object[], circles: object[] = []) => {
  vi.spyOn(api.moderation, 'amIAdmin').mockResolvedValue(true);
  vi.spyOn(api.moderation, 'reports').mockResolvedValue(rows(...people));
  vi.spyOn(api.feed, 'adminReports').mockResolvedValue([]);
  vi.spyOn(api.moderation, 'boardReports').mockResolvedValue([]);
  vi.spyOn(api.moderation, 'eventReports').mockResolvedValue([]);
  vi.spyOn(api.moderation, 'teamupReports').mockResolvedValue([]);
  return vi.spyOn(api.moderation, 'circleReports').mockResolvedValue(rows(...circles));
};

describe('ModeratorCard', () => {
  it('shows nothing to a student and reads no queue', async () => {
    const last = queues([]);
    const admin = vi.spyOn(api.moderation, 'amIAdmin').mockResolvedValue(false);
    const { container } = show();
    await waitFor(() => expect(admin).toHaveBeenCalled());
    expect(container.textContent).toBe('');
    expect(last).not.toHaveBeenCalled();
  });
  it('counts every queue and shows the longest wait', async () => {
    queues([{ created_at: ago(2), category: 'stalking' }], [{ created_at: ago(30) }]);
    show();
    const card = await screen.findByTestId('moderator-card');
    expect(card.textContent).toContain('2 reports waiting for review');
    expect(card.textContent).toContain('overdue, waiting 30 h');
    expect(card.textContent).toContain('1 about stalking');
    expect(card.getAttribute('href')).toBe('/admin');
  });
  it('words a stalking report left over 24 h as urgent', async () => {
    queues([{ created_at: ago(25), category: 'stalking' }, { created_at: ago(1), category: 'stalking' }]);
    show();
    expect((await screen.findByTestId('moderator-card')).textContent).toContain('1 stalking report over 24 h: act now');
  });
  it('says so when a queue cannot be read, instead of showing all clear', async () => {
    queues([]).mockRejectedValue(new Error('offline'));
    show();
    expect((await screen.findByTestId('moderator-card')).textContent).toContain('1 queue could not be checked');
  });
  it.each([['hi', '2 रिपोर्ट समीक्षा', 'समय पार, 30 घंटे'], ['kn', '2 ವರದಿಗಳು ಪರಿಶೀಲನೆಗೆ', 'ಅವಧಿ ಮೀರಿದೆ, 30 ಗಂಟೆ']] as const)('is worded in %s', async (lang, count, wait) => {
    setLang(lang);
    try {
      queues([{ created_at: ago(2), category: 'stalking' }], [{ created_at: ago(30) }]);
      show();
      const card = await screen.findByTestId('moderator-card');
      await waitFor(() => expect(card.textContent).toContain(count));
      expect(card.textContent).toContain(wait);
      expect(card.textContent).not.toMatch(/[A-Za-z]{3}/);
    } finally { setLang('en'); localStorage.clear(); resetLangCache(); }
  });
});
