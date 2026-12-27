import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
afterEach(() => vi.restoreAllMocks());

describe('demo photos', () => {
  it('releases the old picture when a board photo is replaced or removed', async () => {
    resetDemoData();
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++n}`);
    URL.revokeObjectURL = vi.fn();
    await api.auth.signIn('aarav.joshi1@college.edu', DEMO_PASSWORD);
    const id = await api.boards.create({ kind: 'lost', title: 'Blue bottle', details: '', place: '', subject: '', when_at: null, days: 7 });
    await api.boards.setPhoto(id, new Blob(['a']));
    await api.boards.setPhoto(id, new Blob(['b']));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    await api.boards.removePhoto(id);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');
  });
});
