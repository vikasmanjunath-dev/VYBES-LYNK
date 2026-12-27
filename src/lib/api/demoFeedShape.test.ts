import { describe, expect, it } from 'vitest';
import { loadFeed } from './demoFeed';

describe('a stored demo feed of the wrong shape', () => {
  it.each(['null', '7', '{"posts":[]}', '{"posts":[],"votes":{},"hearts":null}', '{"posts":[null,3]}'])('loads %s as a usable feed', (raw) => {
    localStorage.setItem('vl-demo-feed', raw);
    const s = loadFeed();
    for (const list of [s.posts, s.votes, s.hearts, s.reports, s.reveals, s.log]) expect(Array.isArray(list)).toBe(true);
    expect(s.posts.every((p) => typeof p === 'object' && p !== null)).toBe(true);
    localStorage.clear();
  });
});
