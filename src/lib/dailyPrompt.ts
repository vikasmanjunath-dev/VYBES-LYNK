export interface Prompt { id: 1 | 2 | 3 | 4 | 5 | 6 | 7; q: string; a: { label: string; interest: string }; b: { label: string; interest: string } }

const PROMPTS: Prompt[] = [
  { id: 1, q: 'Who is watching the match tonight?', a: { label: 'Me!', interest: 'cricket' }, b: { label: 'Not today', interest: 'movies' } },
  { id: 2, q: 'Study spot today?', a: { label: 'Library', interest: 'reading' }, b: { label: 'Canteen table', interest: 'food' } },
  { id: 3, q: 'Pick one for the weekend', a: { label: 'Trek or trip', interest: 'travel' }, b: { label: 'Sleep and series', interest: 'series' } },
  { id: 4, q: 'Playlist mood?', a: { label: 'Lo-fi focus', interest: 'music' }, b: { label: 'Party mix', interest: 'dance' } },
  { id: 5, q: 'Side project time?', a: { label: 'Building something', interest: 'coding' }, b: { label: 'Learning something', interest: 'learning' } },
  { id: 6, q: 'Chai or coffee?', a: { label: 'Chai', interest: 'chai' }, b: { label: 'Coffee', interest: 'coffee' } },
  { id: 7, q: 'Evening plan?', a: { label: 'Gym or sports', interest: 'fitness' }, b: { label: 'Gaming', interest: 'gaming' } },
];

/** Same question for everyone on the same calendar day (local time). */
export function promptFor(date = new Date()): Prompt {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return PROMPTS[day % PROMPTS.length]!;
}
