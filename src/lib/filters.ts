import { getLang, translate } from './i18n';
import type { PeopleFilters, Profile } from './types';

export const EMPTY_FILTERS: PeopleFilters = {
  query: '', branch: '', course: '', year: null, ageMin: null, ageMax: null, interests: [], vibes: [],
};

export function normalizeTag(t: string): string {
  return t.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Make any stored/untrusted object a valid PeopleFilters (unknown keys dropped, bad values reset). */
export function sanitizeFilters(raw: unknown): PeopleFilters {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const tags = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 30)).slice(0, 6) : []);
  return { query: str(r.query, 60), branch: str(r.branch, 60), course: str(r.course, 60), year: num(r.year), ageMin: num(r.ageMin), ageMax: num(r.ageMax), interests: tags(r.interests), vibes: tags(r.vibes) };
}

/** A short default name for a search, e.g. "CSE · Year 2 · music". */
export function describeFilters(f: Partial<PeopleFilters>): string {
  const parts: string[] = [];
  if (f.query?.trim()) parts.push(f.query.trim());
  if (f.branch) parts.push(f.branch);
  if (f.course) parts.push(f.course);
  if (f.year != null) parts.push(translate(getLang(), 'find.s.year').replace('{n}', String(f.year)));
  if (f.ageMin != null || f.ageMax != null) parts.push(translate(getLang(), 'fi.yrs').replace('{a}', f.ageMax == null ? `${f.ageMin}+` : f.ageMin == null ? `≤${f.ageMax}` : `${f.ageMin}-${f.ageMax}`));
  if (f.interests?.length) parts.push(f.interests.slice(0, 2).join(', '));
  if (f.vibes?.length) parts.push(f.vibes.slice(0, 2).join(', '));
  return parts.join(' · ').slice(0, 30);
}

export function countActiveFilters(f: Partial<PeopleFilters>): number {
  let n = 0;
  if (f.query?.trim()) n++;
  if (f.branch) n++;
  if (f.course) n++;
  if (f.year != null) n++;
  if (f.ageMin != null || f.ageMax != null) n++;
  if (f.interests?.length) n++;
  if (f.vibes?.length) n++;
  return n;
}

/**
 * Client-side mirror of public.search_people (SQL). Semantics:
 *  - query: case-insensitive name fragment, OR exact USN (when `usnOf` is provided)
 *  - branch / course / year: exact match
 *  - age: inclusive range, either end optional
 *  - interests / vibes: person matches if they have ANY of the selected values
 *  - everything combined with AND
 */
export function filterPeople<T extends Pick<Profile, 'full_name' | 'branch' | 'year' | 'vibes'> & Partial<Pick<Profile, 'interests' | 'course' | 'age'>>>(
  people: T[],
  f: Partial<PeopleFilters>,
  opts: { usnOf?: (p: T) => string | undefined } = {},
): T[] {
  const q = f.query?.trim().toLowerCase() ?? '';
  const wantInterests = (f.interests ?? []).map(normalizeTag).filter(Boolean);
  const wantVibes = f.vibes ?? [];
  return people.filter((p) => {
    if (q) {
      const nameHit = p.full_name.toLowerCase().includes(q);
      const usn = opts.usnOf?.(p);
      const usnHit = !!usn && usn.toLowerCase() === q;
      if (!nameHit && !usnHit) return false;
    }
    if (f.branch && p.branch !== f.branch) return false;
    if (f.course && p.course !== f.course) return false;
    if (f.year != null && p.year !== f.year) return false;
    if ((f.ageMin != null || f.ageMax != null) && p.age == null) return false; // hidden age never matches an age filter
    if (f.ageMin != null && p.age != null && p.age < f.ageMin) return false;
    if (f.ageMax != null && p.age != null && p.age > f.ageMax) return false;
    if (wantInterests.length && !(p.interests ?? []).some((i) => wantInterests.includes(i))) return false;
    if (wantVibes.length && !p.vibes.some((v) => wantVibes.includes(v))) return false;
    return true;
  });
}
