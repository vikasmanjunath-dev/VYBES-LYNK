import { describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

describe('demo feed switched off', () => {
  it('stays off and lists nothing, even when a list call runs', async () => {
    const api = createDemoApi(); resetDemoData();
    await api.auth.signIn('aarav.joshi1@college.edu', DEMO_PASSWORD);
    localStorage.setItem('vl-demo-feed', 'off');
    expect(await api.feed.list('story', { limit: 30, offset: 0 })).toEqual([]);
    expect(await api.feed.enabled()).toBe(false);
    await expect(api.feed.post({ kind: 'story', body: 'hello campus', mood: 'ocean', days: 1 } as never)).rejects.toMatchObject({ code: 'feed_off' });
  });
});
