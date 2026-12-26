import { beforeEach, describe, expect, it } from 'vitest';
import { clearDeviceTraces, countDeviceTraces } from './deviceData';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe('device traces', () => {
  it('counts and clears drafts, recents, dismissed suggestions and digest marks only', () => {
    localStorage.setItem('vl-recent:u1', '["a"]');
    localStorage.setItem('vl-suggest-dismissed:u1', '[]');
    localStorage.setItem('vl-digest-seen:u1', '2026-11-25');
    localStorage.setItem('vl-prompt-answered', '1');
    localStorage.setItem('vl-quiz-skip:u1', '1');
    sessionStorage.setItem('vl-ss:draft:chat:1', '"hi"');
    for (const keep of ['vl-lang', 'vl-theme', 'vl-notify:u1', 'vl-quiet:u1', 'vl-meetup-u1-2026-11-25', 'vl-quiz-skip']) localStorage.setItem(keep, '1');
    expect(countDeviceTraces()).toBe(6);
    expect(clearDeviceTraces()).toBe(6);
    expect(countDeviceTraces()).toBe(0);
    for (const keep of ['vl-lang', 'vl-theme', 'vl-notify:u1', 'vl-quiet:u1', 'vl-meetup-u1-2026-11-25', 'vl-quiz-skip']) expect(localStorage.getItem(keep)).toBe('1');
  });
});
