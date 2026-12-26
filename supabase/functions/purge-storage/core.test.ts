import { describe, expect, it, vi } from 'vitest';
import { runPurge, type PurgeDeps } from './core';

const jobs = [{ id: 1, bucket: 'avatars', path: 'u/a.jpg' }, { id: 2, bucket: 'avatars', path: 'u/b.jpg' }, { id: 3, bucket: 'other', path: 'x.png' }];
function deps(over: Partial<PurgeDeps> = {}): PurgeDeps & { done: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> } {
  return {
    claim: vi.fn(async () => jobs),
    remove: vi.fn(async () => ({ error: null })),
    done: vi.fn(async () => undefined),
    ...over,
  } as never;
}

describe('runPurge', () => {
  it('does nothing when the queue is empty', async () => {
    const d = deps({ claim: async () => [] });
    expect(await runPurge(d)).toEqual({ claimed: 0, removed: 0, failed: 0 });
    expect(d.remove).not.toHaveBeenCalled();
    expect(d.done).not.toHaveBeenCalled();
  });
  it('removes files per bucket and marks them done', async () => {
    const d = deps();
    expect(await runPurge(d)).toEqual({ claimed: 3, removed: 3, failed: 0 });
    expect(d.remove).toHaveBeenCalledWith('avatars', ['u/a.jpg', 'u/b.jpg']);
    expect(d.remove).toHaveBeenCalledWith('other', ['x.png']);
    expect(d.done).toHaveBeenCalledWith([1, 2, 3]);
  });
  it('leaves failed deletions in the queue (not marked done)', async () => {
    const d = deps({ remove: vi.fn(async (b: string) => (b === 'other' ? { error: { message: 'boom' } } : { error: null })) });
    expect(await runPurge(d)).toEqual({ claimed: 3, removed: 2, failed: 1 });
    expect(d.done).toHaveBeenCalledWith([1, 2]);
  });
  it('does not mark anything done when every deletion fails', async () => {
    const d = deps({ remove: vi.fn(async () => ({ error: { message: 'down' } })) });
    expect(await runPurge(d)).toEqual({ claimed: 3, removed: 0, failed: 3 });
    expect(d.done).not.toHaveBeenCalled();
  });
  it('a thrown removal fails that bucket only', async () => {
    const d = deps({ remove: vi.fn(async (b: string) => { if (b === 'avatars') throw new Error('network'); return { error: null }; }) });
    expect(await runPurge(d)).toEqual({ claimed: 3, removed: 1, failed: 2 });
    expect(d.done).toHaveBeenCalledWith([3]);
  });
});
