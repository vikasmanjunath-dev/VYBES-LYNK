import type { ReportCategory } from '../lib/types';
function list(raw: string | undefined, fallback: string[]): string[] {
  const items = (raw ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
}

/** Must match the CHECK constraint on profiles.vibes in the SQL migration. */
export const VIBES = [
  'Chill', 'Gym', 'Coder', 'Artsy', 'Foodie', 'Gamer', 'Night Owl', 'Sports', 'Music', 'Bookworm',
] as const;
export type Vibe = (typeof VIBES)[number];

export const MAX_VIBES = 3;
export const MAX_INTERESTS = 10;
export const MAX_INTEREST_LEN = 24;
export const MAX_BIO = 280;
export const MIN_AGE = 18;
export const MAX_AGE = 60;

export const BRANCHES = list(import.meta.env.VITE_BRANCHES, [
  'CSE', 'ISE', 'AIML', 'Data Science', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Biotech', 'Architecture',
]);
export const COURSES = list(import.meta.env.VITE_COURSES, ['B.E.', 'B.Tech', 'B.Arch', 'M.Tech', 'MBA', 'MCA']);
export const YEARS = [1, 2, 3, 4, 5] as const;

export const SUGGESTED_INTERESTS = [
  'cricket', 'football', 'chess', 'photography', 'anime', 'hackathons', 'guitar', 'dance', 'startups',
  'badminton', 'movies', 'trekking', 'ai', 'design', 'poetry', 'coffee',
];

export const REPORT_REASONS: { label: string; category: ReportCategory }[] = [
  { label: 'Following or watching me', category: 'stalking' },
  { label: 'Makes me feel unsafe', category: 'harassment' },
  { label: 'Harassment or bullying', category: 'harassment' },
  { label: 'Fake or impersonating profile', category: 'impersonation' },
  { label: 'Inappropriate photo or bio', category: 'inappropriate' },
  { label: 'Spam or scam', category: 'spam' },
  { label: 'Something else', category: 'other' },
];
