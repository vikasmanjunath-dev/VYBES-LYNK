import { getLang, translate, type Key } from './i18n';

export type ErrorCode =
  | 'not_authenticated' | 'self_request' | 'unavailable' | 'already_connected' | 'already_pending'
  | 'incoming_pending' | 'cooldown' | 'rate_limited' | 'not_found' | 'invalid_transition'
  | 'consent_required' | 'invalid_location' | 'usn_taken' | 'invalid_usn' | 'email_domain_not_allowed'
  | 'account_restricted' | 'not_connected' | 'invalid_message' | 'forbidden' | 'invalid_action' | 'feed_off' | 'terms_required'
  | 'invalid_board_post' | 'board_limit' | 'mentor_year' | 'invalid_event' | 'event_limit' | 'event_full' | 'invalid_code' | 'checkin_closed' | 'invalid_teamup' | 'teamup_limit' | 'team_full' | 'already_applied' | 'too_many_pending' | 'expired' | 'invalid_circle' | 'name_taken' | 'circle_limit' | 'circle_full' | 'circle_banned' | 'not_official' | 'already_reported' | 'invalid_report' | 'signup_not_allowed' | 'usn_not_verified' | 'invalid_avatar' | 'invalid_credentials' | 'email_not_confirmed' | 'email_taken' | 'weak_password' | 'already_verified' | 'already_has_usn' | 'invalid_request' | 'too_new' | 'contact_info' | 'already_voted' | 'scam_risk' | 'verify_first' | 'room_limit' | 'room_full' | 'already_onboarded' | 'invalid_name' | 'invalid_age' | 'invalid_year' | 'invalid_profile' | 'network' | 'unknown';

export class ApiError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ApiError';
    this.code = code;
  }
}

const MESSAGES: Record<ErrorCode, string> = {
  not_authenticated: 'Please log in again.',
  self_request: "You can't do that to yourself.",
  unavailable: 'This is no longer available.',
  already_connected: "You're already connected.",
  already_pending: 'Your request is already waiting for a reply.',
  incoming_pending: 'They already sent you a request - accept it instead!',
  cooldown: 'This request was declined recently. Try again later.',
  rate_limited: "You've hit the hourly limit. Please slow down and try again later.",
  scam_risk: 'Posts that ask for fees, deposits, OTPs or chat-app contacts are not allowed here.',
  verify_first: 'Only verified students can post openings. Ask a moderator to verify you in Safety, or share it as a referral or tip.',
  room_limit: 'You already have a study room open. Close it first.',
  room_full: 'This study room is full (12 people).',
  too_new: 'This unlocks 24 hours after you join. Text chat works right away.',
  contact_info: 'Please leave out links, @handles, e-mail addresses and phone numbers.',
  already_voted: 'You already voted in this poll.',
  not_found: 'That request no longer exists.',
  invalid_transition: 'That request was already updated. Refreshing...',
  consent_required: 'Please accept the location consent first.',
  invalid_location: 'We could not read a valid location.',
  already_verified: 'You are already verified.',
  already_has_usn: 'Your USN is already saved.',
  invalid_request: 'Pick one of the options and try again.',
  usn_taken: 'That USN is already registered.',
  invalid_usn: "That USN doesn't look right for this college.",
  email_domain_not_allowed: 'Please use your college email address.',
  account_restricted: 'Your account is restricted right now.',
  feed_off: 'The feed is not open yet.',
  not_connected: 'You can only chat with people you are connected to.',
  invalid_message: 'Messages must be 1-1000 characters.',
  forbidden: "You don't have permission to do that.",
  invalid_action: 'Unknown action.',
  terms_required: 'Please accept the Terms and Privacy Policy.',
  invalid_event: 'Check the event: a title of 4-80 characters, a start within the next 90 days, no more than 12 hours long, a venue up to 80, details up to 400 and a capacity of 2-1000 (not below the people already going).',
  event_limit: 'You already have 3 upcoming events. Cancel or finish one first.',
  invalid_board_post: 'Check the post: a title of 4-80 characters, details up to 400, a place up to 40, a subject up to 30 (needed for notes and mentoring), 1-30 days, and a ride time within the next 30 days.',
  board_limit: 'You already have 3 open posts. Close one first.',
  mentor_year: 'Mentor offers are for students in year 3 or above. You can still ask for a mentor.',
  event_full: 'This event is full. You can join the waitlist or mark yourself as interested.',
  invalid_code: 'That check-in code is not right. Ask the host to show it again.',
  checkin_closed: 'Check-in opens an hour before the start and closes an hour after the end.',
  invalid_teamup: 'Check the post: a title of 4-80 characters, details up to 400, a subject up to 30, and 1-9 places.',
  teamup_limit: 'You already have 3 open posts. Close one first.',
  team_full: 'This team is already full.',
  already_applied: 'You already answered this post.',
  too_many_pending: 'You have 10 answers waiting. Wait for replies or withdraw one first.',
  expired: 'This post has expired.',
  invalid_circle: 'Check the circle details: a name of 2-40 characters, a description up to 280, and a meet-up time within the next 90 days.',
  name_taken: 'A circle with that name already exists. Try another name.',
  not_official: 'Announcements are only for official clubs.',
  circle_limit: "You've reached the limit for circles you can own or join. Leave one first.",
  circle_full: 'This circle is full.',
  circle_banned: "You can't join this circle.",
  already_reported: 'You already have an open report about this person. Our moderators will review it.',
  invalid_report: 'That report could not be sent. Please pick a reason and try again.',
  signup_not_allowed: "We couldn't create your account. Check your college email and USN, or contact the address in the Privacy Policy.",
  usn_not_verified: "We couldn't match that USN to the student list. Check it, or contact the address in the Privacy Policy.",
  invalid_avatar: 'That photo link is not allowed. Upload a photo instead.',
  invalid_credentials: 'Wrong email or password.',
  email_not_confirmed: 'Please confirm your email first - check your inbox.',
  email_taken: 'An account with this email already exists.',
  weak_password: 'Choose a stronger password (at least 8 characters).',
  already_onboarded: 'Your profile is already set up.',
  invalid_name: 'Enter your full name (at least 2 characters).',
  invalid_age: 'You must be 18 or older (max 60).',
  invalid_year: 'Pick your year.',
  invalid_profile: 'Pick your branch and course.',
  network: "Can't reach the server. Check your connection.",
  unknown: 'Something went wrong. Please try again.',
};

export const ERROR_CODES = Object.keys(MESSAGES) as ErrorCode[];
const KNOWN = new Set<string>(ERROR_CODES);

/** Turns anything thrown (ApiError, Supabase error, fetch failure) into an ApiError. */
export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const msg = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const bare = msg.trim();
  if (KNOWN.has(bare)) return new ApiError(bare as ErrorCode, bare);
  const lower = bare.toLowerCase();
  if (lower.includes('invalid login credentials')) return new ApiError('invalid_credentials', bare);
  if (lower.includes('email not confirmed')) return new ApiError('email_not_confirmed', bare);
  if (lower.includes('already registered') || lower.includes('already been registered')) return new ApiError('email_taken', bare);
  if (lower.includes('password') && (lower.includes('least') || lower.includes('weak'))) return new ApiError('weak_password', bare);
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return new ApiError('network', bare);
  }
  // GoTrue hides trigger exceptions behind this generic text; our trigger only fails for the reasons below.
  if (lower.includes('database error saving new user')) return new ApiError('signup_not_allowed', 'signup_rejected');
  return new ApiError('unknown', bare);
}

export function friendlyMessage(e: unknown): string {
  const err = toApiError(e);
  if (err.message === 'signup_rejected') {
    // GoTrue hides the real reason; one generic message so sign-up cannot be used to probe which USNs exist or are banned.
    return inLanguage('signup_rejected', "We couldn't create your account. Check that you used your college email and your own USN. If you think this is a mistake, contact the address in the Privacy Policy.");
  }
  return inLanguage(err.code, MESSAGES[err.code]);
}

/** Every code has a Hindi and Kannada message; the English one is the fallback until that dictionary has loaded. */
function inLanguage(code: ErrorCode | 'signup_rejected', english: string): string {
  const lang = getLang();
  if (lang === 'en') return english;
  const key = `err.${code}` as Key;
  const text = translate(lang, key);
  return !text || text === key ? english : text;
}
