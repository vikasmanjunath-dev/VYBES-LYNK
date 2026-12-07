import { describe, expect, it } from 'vitest';
import { MAX_VIBES, VIBES } from '../config/options';
import { matchPercent, profileMatchPercent } from './match';
import { QUIZ, quizResult } from './vibeQuiz';

describe('vibe quiz', () => {
  it('caps vibes, keeps existing ones and adds interests', () => {
    const all = Object.fromEntries(QUIZ.map((q) => [q.id, 0]));
    const r = quizResult(all, { vibes: ['Artsy'], interests: ['chess'] });
    expect(r.vibes.length).toBeLessThanOrEqual(MAX_VIBES);
    expect(r.vibes).toContain('Sports');
    expect(r.interests).toContain('chess');
    expect(r.interests).toContain('football');
  });
  it('ignores unanswered questions', () => { expect(quizResult({}).vibes).toEqual([]); });
});

describe('match percent', () => {
  it('hides weak matches and caps strong ones', () => {
    expect(matchPercent(2)).toBeNull();
    expect(matchPercent(100)).toBe(98);
  });
  it('scores shared interests and vibes', () => {
    const a = { interests: ['a', 'b'], vibes: ['Gym'] }; const b = { interests: ['a', 'b'], vibes: ['Gym'] };
    expect(profileMatchPercent(a, b)).toBe(Math.round((8 / 21) * 100));
    expect(profileMatchPercent(a, { interests: [], vibes: [] })).toBeNull();
  });
});

import { ARCHETYPES, quizArchetype } from './vibeQuiz';
describe('quiz depth and archetypes', () => {
  it('has 12 questions with 3 options each and an archetype for every vibe', () => {
    expect(QUIZ).toHaveLength(12);
    expect(QUIZ.every((q) => q.options.length === 3)).toBe(true);
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(12);
    expect(Object.keys(ARCHETYPES).sort()).toEqual([...VIBES].sort());
  });
  it('every vibe can be reached as a top result', () => {
    const reachable = new Set<string>();
    for (const q of QUIZ) for (const o of q.options) for (const v of o.vibes ?? []) reachable.add(v);
    expect([...reachable].sort()).toEqual([...VIBES].sort());
  });
  it('picks the top vibe and a different runner-up; null when unanswered', () => {
    expect(quizArchetype({})).toBeNull();
    const a = quizArchetype(Object.fromEntries(QUIZ.map((q) => [q.id, 1])))!;
    expect(a.top).toBeTruthy();
    expect(a.runnerUp).not.toBe(a.top);
  });
});
