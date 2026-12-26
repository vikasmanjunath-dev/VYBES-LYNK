import { isToday } from './dayLabel';
import { deviceLocale } from './badgeText';
import { cleanName, cleanText } from './text';
import { careerProblem, isCareerKind } from './career';
import { BOARD_KINDS, BOARD_LIMITS, type BoardKind, type BoardPost } from './types';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const kindMeta = (k: BoardKind | string) => BOARD_KINDS.find((x) => x.id === k);
export const kindLabel = (k: BoardKind | string): string => kindMeta(k)?.label ?? 'Post';

export interface BoardForm { kind: BoardKind; title: string; details: string; place: string; subject: string; when: string; days: string }
export type BoardErrors = Partial<Record<keyof BoardForm, string>>;

/** Early feedback only: the server applies the same limits and is the authority. `year` = the author's study year (mentor offers need year 3+). */
export function validateBoardForm(f: BoardForm, year: number, now = Date.now()): BoardErrors {
  const out: BoardErrors = {};
  const meta = kindMeta(f.kind);
  const title = cleanName(f.title);
  if (title.length < BOARD_LIMITS.title[0] || title.length > BOARD_LIMITS.title[1]) out.title = `Use ${BOARD_LIMITS.title[0]}-${BOARD_LIMITS.title[1]} characters.`;
  if (cleanName(f.place).length > BOARD_LIMITS.place) out.place = `At most ${BOARD_LIMITS.place} characters.`;
  if (cleanText(f.details, true).trim().length > BOARD_LIMITS.details) out.details = `At most ${BOARD_LIMITS.details} characters.`;
  const subject = cleanName(f.subject);
  if (meta?.subject && !subject) out.subject = 'Add the subject or topic.';
  else if (subject.length > BOARD_LIMITS.subject) out.subject = `At most ${BOARD_LIMITS.subject} characters.`;
  if (meta?.time && f.when) {
    const t = new Date(f.when).getTime();
    if (Number.isNaN(t)) out.when = 'Pick a valid time.';
    else if (t < now - HOUR) out.when = 'That time has passed.';
    else if (t > now + 30 * DAY) out.when = 'Within the next 30 days.';
  }
  if (isCareerKind(f.kind)) {
    const bad = careerProblem([f.title, f.details, f.place, f.subject]);
    if (bad === 'contact_info') out.details = 'Please leave out links, handles and phone numbers.';
    else if (bad === 'scam_risk') out.details = 'Posts that ask for fees, deposits, OTPs or chat-app contacts are not allowed.';
  }
  const d = Number(f.days);
  if (!Number.isInteger(d) || d < 1 || d > BOARD_LIMITS.daysMax) out.days = `Between 1 and ${BOARD_LIMITS.daysMax} days.`;
  if (f.kind === 'mentor_offer' && year < BOARD_LIMITS.mentorMinYear) out.kind = 'Mentor offers are for students in year 3 or above. You can ask for a mentor instead.';
  return out;
}
export const hasBoardErrors = (e: BoardErrors) => Object.keys(e).length > 0;

/** "Expires in 3 days" / "Expires today" / "Expired" / "Closed". */
export function expiryText(p: Pick<BoardPost, 'status' | 'expires_at'>, now = Date.now()): string {
  if (p.status === 'closed') return 'Closed';
  const left = new Date(p.expires_at).getTime() - now;
  if (p.status === 'expired' || left <= 0) return 'Expired';
  const days = Math.floor(left / DAY) || (isToday(p.expires_at, now) ? 0 : 1);
  return days >= 1 ? `Expires in ${days} day${days === 1 ? '' : 's'}` : 'Expires today';
}

/** An open post in its last day, worth drawing attention to. */
export const expiresToday = (p: Pick<BoardPost, 'status' | 'expires_at'>, now = Date.now()): boolean => expiryText(p, now) === 'Expires today';

export function rideTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString(deviceLocale(), { weekday: 'short', day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString(deviceLocale(), { hour: 'numeric', minute: '2-digit' })}`;
}

/** One line under the title: place, subject, ride time. */
export function postFacts(p: Pick<BoardPost, 'place' | 'subject' | 'when_at'>): string[] {
  return [p.subject, p.place, rideTime(p.when_at)].filter(Boolean);
}

export const RIDE_SAFETY = 'Meet in a public place on campus, tell a friend where you are going, and keep phone numbers out of posts. Message through Connect.';
export const KIND_HELP: Record<BoardKind, string> = {
  lost: 'Describe it without giving away a detail only the owner would know.',
  found: 'Say where you found it. Ask the owner to describe it before you hand it over.',
  ride_offer: 'Where from and to, and when. Seats and costs are between you and the rider.',
  ride_need: 'Where from and to, and when.',
  notes: 'Share notes for a subject. Only share what you made yourself.',
  mentor_offer: 'Year 3 and above. Say which subject you can help with.',
  mentor_ask: 'Say what you want to get better at.',
  study_now: 'Where you are studying and what for. Close it when you leave.',
  skill_swap: 'What you can teach and what you want to learn.',
  internship: 'Company in Subject, the role in the title. Verified students only. No fees, no links.',
  referral: 'Company in Subject. Say what you can help with: a referral, a tip about the process.',
  interview: 'Company in Subject. What rounds there were and what was asked, without names.',
  seeking: 'Domain or company in Subject, and what you are looking for.',
  canteen_split: 'What you are ordering, where and when. Split the bill in person; never send money to a stranger first.',
};
