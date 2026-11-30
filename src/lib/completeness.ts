import type { Profile } from './types';

export type Step = 'photo' | 'bio' | 'interests' | 'vibes';
export const BIO_MIN = 20;
export const INTERESTS_MIN = 3;

/** What a profile still lacks, in the order we suggest doing it. Pure so the rules are testable. */
export function missingSteps(p: Pick<Profile, 'avatar_url' | 'bio' | 'interests' | 'vibes'>): Step[] {
  const out: Step[] = [];
  if (!p.avatar_url) out.push('photo');
  if (p.bio.trim().length < BIO_MIN) out.push('bio');
  if (p.interests.length < INTERESTS_MIN) out.push('interests');
  if (p.vibes.length < 1) out.push('vibes');
  return out;
}
export const completeness = (p: Parameters<typeof missingSteps>[0]): number => Math.round(((4 - missingSteps(p).length) / 4) * 100);

const key = (u: string) => `vl-profile-nudge:${u}`;
export const nudgeDismissed = (u: string): boolean => { try { return localStorage.getItem(key(u)) === '1'; } catch { return false; } };
export const dismissNudge = (u: string): void => { try { localStorage.setItem(key(u), '1'); } catch { /* shows again next visit */ } };
