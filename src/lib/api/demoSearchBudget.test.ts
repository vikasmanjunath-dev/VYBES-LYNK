import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
beforeEach(async () => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); await api.auth.signIn('aarav.joshi1@college.edu', DEMO_PASSWORD); });

describe('demo people search has the server budget (search_people)', () => {
  it('refuses the 151st search in an hour', async () => {
    for (let i = 0; i < 150; i++) await api.profiles.search({ query: 'zzzz' });
    await expect(api.profiles.search({ query: 'zzzz' })).rejects.toMatchObject({ code: 'rate_limited' });
  }, 60_000);
  it('stops serving past the offset cap', async () => {
    expect(await api.profiles.search({}, { limit: 30, offset: 301 })).toEqual([]);
  });
});
