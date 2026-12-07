import { MAX_INTERESTS, MAX_INTEREST_LEN, MAX_VIBES, VIBES, type Vibe } from '../config/options';

export interface QuizOption { label: string; vibes?: Vibe[]; interests?: string[] }
export interface QuizQuestion { id: string; q: string; options: QuizOption[] }

/** Twelve quick tap questions. Each answer adds vibes and interests; nothing else is read or stored. */
export const QUIZ: QuizQuestion[] = [
  { id: 'weekend', q: 'Perfect Saturday?', options: [
    { label: 'Match or gym', vibes: ['Sports', 'Gym'], interests: ['football', 'fitness'] },
    { label: 'Hackathon or side project', vibes: ['Coder'], interests: ['coding', 'startups'] },
    { label: 'Sleep, then series', vibes: ['Chill', 'Night Owl'], interests: ['movies', 'series'] },
  ] },
  { id: 'sound', q: 'Your headphones are playing…', options: [
    { label: 'Playlists on repeat', vibes: ['Music'], interests: ['music'] },
    { label: 'A podcast or audiobook', vibes: ['Bookworm'], interests: ['podcasts', 'reading'] },
    { label: 'Silence, I am focused', vibes: ['Coder', 'Bookworm'] },
  ] },
  { id: 'food', q: 'Canteen order?', options: [
    { label: 'Always trying something new', vibes: ['Foodie'], interests: ['food', 'cafes'] },
    { label: 'Same thing, every day', vibes: ['Chill'] },
    { label: 'Whatever is cheapest', vibes: ['Night Owl'], interests: ['maggi'] },
  ] },
  { id: 'free', q: 'Free hour on campus?', options: [
    { label: 'Sketch, design or photos', vibes: ['Artsy'], interests: ['design', 'photography'] },
    { label: 'Quick game session', vibes: ['Gamer'], interests: ['gaming', 'esports'] },
    { label: 'Library corner', vibes: ['Bookworm'], interests: ['reading'] },
  ] },
  { id: 'clock', q: 'When are you at your best?', options: [
    { label: 'Early morning', vibes: ['Gym', 'Sports'] },
    { label: 'After midnight', vibes: ['Night Owl', 'Coder'] },
    { label: 'Whenever, I flow', vibes: ['Chill'] },
  ] },
  { id: 'group', q: 'Your ideal group?', options: [
    { label: 'Study squad', interests: ['study groups', 'exams'], vibes: ['Bookworm'] },
    { label: 'Build team', interests: ['projects', 'open source'], vibes: ['Coder'] },
    { label: 'Fun crew', interests: ['trips', 'events'], vibes: ['Chill', 'Foodie'] },
  ] },
  { id: 'fest', q: 'At the college fest you are…', options: [
    { label: 'On stage', vibes: ['Music', 'Artsy'], interests: ['dance', 'singing'] },
    { label: 'In the tech events', vibes: ['Coder', 'Gamer'], interests: ['hackathons'] },
    { label: 'At the food stalls', vibes: ['Foodie'], interests: ['food'] },
  ] },
  { id: 'deadline', q: 'A deadline is tomorrow. You…', options: [
    { label: 'Pull an all-nighter', vibes: ['Night Owl', 'Coder'], interests: ['assignments'] },
    { label: 'Finished it last week', vibes: ['Bookworm'], interests: ['planning'] },
    { label: 'Panic-text the group chat', vibes: ['Chill'], interests: ['study groups'] },
  ] },
  { id: 'trip', q: 'Group trip plan?', options: [
    { label: 'Trek or a long ride', vibes: ['Sports', 'Gym'], interests: ['trekking', 'cycling'] },
    { label: 'Cafe-hop and photos', vibes: ['Foodie', 'Artsy'], interests: ['cafes', 'photography'] },
    { label: 'Playlist, window seat, vibes', vibes: ['Music', 'Chill'], interests: ['road trips'] },
  ] },
  { id: 'skill', q: 'Pick a new skill', options: [
    { label: 'Learn an instrument', vibes: ['Music'], interests: ['guitar', 'music'] },
    { label: 'Build an app', vibes: ['Coder'], interests: ['app dev', 'coding'] },
    { label: 'Learn a sport', vibes: ['Sports'], interests: ['badminton', 'cricket'] },
  ] },
  { id: 'screen', q: 'Screen time goes to…', options: [
    { label: 'Ranked matches', vibes: ['Gamer'], interests: ['gaming'] },
    { label: 'Reels and edits', vibes: ['Artsy'], interests: ['video editing'] },
    { label: 'Docs and YouTube tutorials', vibes: ['Coder', 'Bookworm'], interests: ['learning'] },
  ] },
  { id: 'rain', q: 'Rainy evening?', options: [
    { label: 'Chai and a good book', vibes: ['Bookworm', 'Chill'], interests: ['chai', 'reading'] },
    { label: 'Indoor game night', vibes: ['Gamer', 'Chill'], interests: ['board games'] },
    { label: 'Gym anyway', vibes: ['Gym'], interests: ['fitness'] },
  ] },
];

/** Each vibe becomes a short, friendly archetype shown on the profile. The stored value is only the vibe name. */
export const ARCHETYPES: Record<Vibe, { name: string; blurb: string }> = {
  Chill: { name: 'The Calm Connector', blurb: 'Easy to talk to, hard to rattle. Everyone ends up in your group.' },
  Gym: { name: 'The Grind Starter', blurb: 'Up before the alarm and pulling others along.' },
  Coder: { name: 'The Night-Shift Builder', blurb: 'Always one commit away from shipping something.' },
  Artsy: { name: 'The Pixel Dreamer', blurb: 'Sees the design in everything, camera never far.' },
  Foodie: { name: 'The Canteen Critic', blurb: 'Knows every stall and what is worth the queue.' },
  Gamer: { name: 'The Clutch Player', blurb: 'Calm under pressure, loud in the lobby.' },
  'Night Owl': { name: 'The Midnight Thinker', blurb: 'Best ideas arrive after 11 pm.' },
  Sports: { name: 'The Team Spirit', blurb: 'Plays hard, cheers harder, always up for a match.' },
  Music: { name: 'The Playlist Poet', blurb: 'Life has a soundtrack and you curate it.' },
  Bookworm: { name: 'The Quiet Scholar', blurb: 'Deep in a book or a topic, great company once you start talking.' },
};

/** The top vibe and the runner-up from the picks (ties broken by the VIBES order). Null when nothing was answered. */
export function quizArchetype(answers: Record<string, number>): { top: Vibe; runnerUp: Vibe | null } | null {
  const tally = new Map<Vibe, number>();
  for (const q of QUIZ) for (const v of q.options[answers[q.id] ?? -1]?.vibes ?? []) tally.set(v, (tally.get(v) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1] || VIBES.indexOf(a[0]) - VIBES.indexOf(b[0])).map(([v]) => v);
  return ranked[0] ? { top: ranked[0], runnerUp: ranked[1] ?? null } : null;
}

/** Turns picks (option index per question id) into at most MAX_VIBES top vibes and the interests, merged with what the person already has. */
export function quizResult(answers: Record<string, number>, existing: { vibes: string[]; interests: string[] } = { vibes: [], interests: [] }): { vibes: string[]; interests: string[] } {
  const tally = new Map<string, number>();
  const interests: string[] = [];
  for (const q of QUIZ) {
    const o = q.options[answers[q.id] ?? -1];
    if (!o) continue;
    for (const v of o.vibes ?? []) tally.set(v, (tally.get(v) ?? 0) + 1);
    for (const i of o.interests ?? []) interests.push(i);
  }
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1] || VIBES.indexOf(a[0] as Vibe) - VIBES.indexOf(b[0] as Vibe)).map(([v]) => v);
  const vibes = [...new Set([...top.slice(0, MAX_VIBES), ...existing.vibes])].slice(0, MAX_VIBES);
  const merged = [...new Set([...existing.interests, ...interests])].filter((i) => i.length <= MAX_INTEREST_LEN).slice(0, MAX_INTERESTS);
  return { vibes, interests: merged };
}
