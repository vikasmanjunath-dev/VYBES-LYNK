export interface Profile {
  id: string;
  full_name: string;
  branch: string;
  course: string;
  year: number;
  /** null when the person hides their age. */
  age: number | null;
  bio: string;
  avatar_url: string | null;
  interests: string[];
  vibes: string[];
  created_at: string;
}

/** Columns the API exposes on profiles (usn_hash is never selectable). */
export const PROFILE_COLUMNS =
  'id, full_name, branch, course, year, age, bio, avatar_url, interests, vibes, created_at';

export type MapVisibility = 'everyone' | 'connections';

export interface PrivateSettings {
  usn: string;
  age: number;
  show_age: boolean;
  visibility: MapVisibility;
  phone: string | null;
  share_email: boolean;
  share_phone: boolean;
  share_usn: boolean;
  location_consent_at: string | null;
}

export interface MyPresence {
  is_live: boolean;
  ghost: boolean;
  lat: number | null;
  lng: number | null;
  last_seen: string | null;
  /** When going live ends by itself (null = until I stop). */
  live_until?: string | null;
}

/** Choices for "live for…" in minutes (null = until I stop). Must match public.set_live_timer. */
export const LIVE_TIMER_OPTIONS: { minutes: number | null; label: string }[] = [
  { minutes: null, label: 'Until I stop' }, { minutes: 15, label: '15 minutes' }, { minutes: 30, label: '30 minutes' },
  { minutes: 60, label: '1 hour' }, { minutes: 120, label: '2 hours' }, { minutes: 240, label: '4 hours' },
];

export interface ActivePerson extends Profile {
  lat: number;
  lng: number;
  last_seen: string;
}

/** What the map needs to draw and filter a pin. Bio, interests, course and age are fetched when a card is opened. */
export interface MapPin {
  id: string;
  full_name: string;
  branch: string;
  year: number;
  avatar_url: string | null;
  vibes: string[];
  lat: number;
  lng: number;
}

/** One poll of the map: a full `snapshot`, or a delta (changed pins + ids that are gone). `asOf` is the cursor for the next call. */
export interface PinsResult {
  asOf: string;
  snapshot: boolean;
  pins: MapPin[];
  gone: string[];
}

export type ReportCategory = 'harassment' | 'stalking' | 'impersonation' | 'inappropriate' | 'spam' | 'other';

export type ConnectionStatus = 'pending' | 'accepted' | 'declined';

export interface Connection {
  id: string;
  requester_id: string;
  receiver_id: string;
  status: ConnectionStatus;
  created_at: string;
  updated_at: string;
}

export interface SharedContacts {
  email?: string;
  phone?: string;
  usn?: string;
}

export interface PeopleFilters {
  query: string;
  branch: string;
  course: string;
  year: number | null;
  ageMin: number | null;
  ageMax: number | null;
  interests: string[];
  vibes: string[];
}

export interface SignUpInput {
  fullName: string;
  email: string;
  usn: string;
  branch: string;
  course: string;
  year: number;
  age: number;
  password: string;
  acceptedTerms: boolean;
  /** First-years who have not been given a USN yet. Only honoured by the server for year 1. */
  noUsn?: boolean;
}

/** What a Google-sign-in user still has to provide before the account becomes visible (see complete_profile in the database). */
export interface OnboardingInput {
  fullName: string;
  usn: string;
  branch: string;
  course: string;
  year: number;
  age: number;
  acceptedTerms: boolean;
  noUsn?: boolean;
}

/** none = nothing proven (shown with a red "!"); listed = USN on the college list; email = confirmed college email; moderator = approved by a moderator. */
export type VerificationLevel = 'none' | 'listed' | 'email' | 'moderator';

export interface MyVerification {
  verification: VerificationLevel;
  has_usn: boolean;
  request: { id: string; method: VerificationMethod; status: 'pending' | 'approved' | 'rejected' | 'cancelled'; created_at: string; decision_note: string | null } | null;
  /** Median hours moderators took over the last 30 days; null until there are at least 5 answers. */
  typical_hours?: number | null;
}

export type VerificationMethod = 'no_college_email' | 'no_usn' | 'other' | 'id_card';

/** Moderators only: how fast verification requests are being answered. */
export interface VerificationStats {
  pending: number; overdue: number; oldest_hours: number | null;
  decided_7d: number; decided_30d: number; median_hours: number | null; within_sla_pct: number | null;
  moderators: { name: string; decided: number; median_hours: number | null }[];
}

export interface AdminVerificationRequest {
  id: string; user_id: string; full_name: string; branch: string; year: number; method: VerificationMethod; note: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'; created_at: string; decided_at: string | null; decision_note: string | null;
}

export type GroupScope = 'circle' | 'event' | 'teamup';
export interface GroupMessage {
  id: string; sender_id: string; sender_name: string; sender_avatar: string | null; body: string; created_at: string;
  deleted: boolean; mine: boolean; can_delete: boolean; image_path: string | null;
}
export type FeedKind = 'story' | 'confession' | 'poll';
export type StoryMood = 'sunrise' | 'ocean' | 'forest' | 'grape' | 'ember' | 'slate';
export const STORY_MOODS: StoryMood[] = ['sunrise', 'ocean', 'forest', 'grape', 'ember', 'slate'];
export interface FeedPost {
  id: string; kind: FeedKind; body: string; options: string[] | null; mood: StoryMood | null;
  status: 'pending' | 'active' | 'rejected' | 'hidden' | 'removed'; created_at: string; expires_at: string;
  /** Always null for confessions. */
  author_id: string | null; author_name: string | null; author_avatar: string | null; author_branch: string | null; author_year: number | null;
  is_mine: boolean; hearts: number; hearted: boolean;
  /** Polls: the option I chose, and the vote counts (only after I voted, or when the poll is over, or it is mine). */
  my_vote: number | null; counts: number[] | null;
}
export interface FeedDraft { kind: FeedKind; body: string; options?: string[]; mood?: StoryMood; days?: 1 | 3 | 7 }
export interface AdminFeedPending { id: string; body: string; created_at: string }
export interface AdminFeedReport {
  id: string; reason: string; created_at: string; status: 'open' | 'dismissed' | 'actioned'; action: string | null; admin_note: string | null; reporter_name: string;
  post_id: string; post_kind: FeedKind; post_body: string; post_status: string; author_id: string | null; author_name: string | null; distinct_reporters: number;
}

/** Counts behind my private milestones (never shown to others). */
export interface MyMilestones {
  connections: number; circles: number; hosted: number; going: number; checked_in: number;
  vibe_done: boolean; verified: boolean; filled: boolean;
}
/** The saved vibe quiz result: the top vibe (archetype) and a runner-up. */
export interface VibeResult { top_vibe: string; runner_up: string | null; taken_at: string }

/** A people-search the person saved to re-run later (max 10, synced across devices). */
export interface SavedFilter { id: string; name: string; filters: PeopleFilters; created_at: string }
export const SAVED_FILTER_MAX = 10;
export interface GroupUnread { scope: GroupScope; scope_id: string; name: string; unread: number; last_at: string | null; notify: boolean }
export interface MutedUser { id: string; full_name: string; avatar_url: string | null; created_at: string }
export interface MyAppeal { status: 'pending' | 'upheld' | 'reversed'; created_at: string; decision_note: string | null }
export interface AdminAppeal {
  id: string; user_id: string; user_name: string; message: string; status: 'pending' | 'upheld' | 'reversed'; created_at: string;
  sanction: 'suspended' | 'banned' | 'warned' | null; sanction_note: string | null; decision_note: string | null;
}

export type ProfilePatch = Partial<
  Pick<Profile, 'full_name' | 'branch' | 'course' | 'year' | 'bio' | 'avatar_url' | 'interests' | 'vibes'>
>;

export type PrivatePatch = Partial<Pick<PrivateSettings, 'age' | 'show_age' | 'visibility' | 'phone' | 'share_email' | 'share_phone' | 'share_usn'>>;

export interface BlockedUser {
  id: string;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  image_path?: string | null;
}

export type AccountState = 'active' | 'warned' | 'suspended' | 'banned';

export interface AccountStatus {
  status: AccountState;
  until?: string | null;
  note?: string | null;
}

export type ReportStatus = 'open' | 'dismissed' | 'actioned';
export type AdminAction = 'dismiss' | 'warn' | 'suspend' | 'ban' | 'remove_photo' | 'restore';

export interface AdminReport {
  id: string;
  reason: string;
  created_at: string;
  status: ReportStatus;
  action: string | null;
  admin_note: string | null;
  reporter_id: string;
  reporter_name: string;
  reported_id: string;
  reported_name: string;
  reported_avatar: string | null;
  reported_report_count: number;
  reported_state: AccountState;
  category: ReportCategory;
  /** How many different people reported this person (the count above also includes repeats). */
  distinct_reporters: number;
}

// ---- Interest circles (P1) ----------------------------------------------------------------------------------------------------------
export const CIRCLE_TOPICS = [
  { id: 'academics', label: 'Academics' }, { id: 'tech', label: 'Tech' }, { id: 'sports', label: 'Sports' }, { id: 'arts', label: 'Arts' },
  { id: 'music', label: 'Music' }, { id: 'gaming', label: 'Gaming' }, { id: 'food', label: 'Food' }, { id: 'outdoors', label: 'Outdoors' },
  { id: 'social', label: 'Social' }, { id: 'wellness', label: 'Wellness' }, { id: 'career', label: 'Career' }, { id: 'other', label: 'Other' },
] as const;
export type CircleTopic = (typeof CIRCLE_TOPICS)[number]['id'];
export type CircleRole = 'owner' | 'mod' | 'member';

/** Limits enforced by the server (private.config); the client uses them only to give early feedback. */
export const CIRCLE_LIMITS = { name: [2, 40], description: 280, meetNote: 120, reason: [3, 500], meetMaxDays: 90 } as const;

export interface Circle {
  id: string;
  name: string;
  description: string;
  topic: CircleTopic;
  member_count: number;
  meet_at: string | null;
  meet_note: string | null;
  created_at: string;
  is_member: boolean;
  my_role: CircleRole | null;
  owner_id: string | null;
  owner_name: string | null;
  is_full: boolean;
  joined_at: string | null;
}
export interface CircleMember {
  user_id: string; full_name: string; avatar_url: string | null; branch: string; year: number; role: CircleRole; joined_at: string;
}
export interface CircleDraft { name: string; description: string; topic: CircleTopic }
export interface CirclePatch { description: string; topic: CircleTopic; meet_at: string | null; meet_note: string | null }
export interface CircleFilters { query?: string; topic?: CircleTopic | null; mine?: boolean }
export type CircleAction = 'dismiss' | 'hide' | 'restore';
export interface AdminCircleReport {
  id: string; reason: string; created_at: string; status: ReportStatus; action: string | null; admin_note: string | null;
  reporter_id: string; reporter_name: string; circle_id: string; circle_name: string; circle_status: 'active' | 'hidden';
  member_count: number; owner_id: string | null; owner_name: string | null; distinct_reporters: number;
}

/** A person you may click with, plus the facts behind the ranking (all of it already visible to you). */
export interface Suggestion extends Profile {
  score: number;
  shared_interests: string[];
  shared_vibes: string[];
  /** Names of up to 3 active circles you are both in. */
  shared_circles: string[];
  mutuals: number;
  cross_branch: boolean;
}
export const SUGGESTION_LIMITS = { maxLimit: 20, maxOffset: 40, callsPerHour: 120 } as const;

// ---- Team-ups (P3): "looking for N people" posts for a study topic or a project ----
export type TeamupKind = 'study' | 'project';
export const TEAMUP_KINDS: ReadonlyArray<{ id: TeamupKind; label: string; verb: string }> = [
  { id: 'study', label: 'Study buddy', verb: 'study' },
  { id: 'project', label: 'Project team', verb: 'build' },
];
export const TEAMUP_LIMITS = { title: [4, 80], details: 400, subject: 30, note: 200, slotsMax: 9, daysMax: 30, daysDefault: 14, openPosts: 3, reason: [3, 500] } as const;
export type TeamupStatus = 'open' | 'filled' | 'closed' | 'expired';
export type ResponseStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn';
export interface Teamup {
  id: string; kind: TeamupKind; title: string; details: string; subject: string; slots: number; accepted_count: number;
  status: TeamupStatus; expires_at: string; created_at: string;
  author_id: string; author_name: string; author_avatar: string | null; author_branch: string; author_year: number;
  is_mine: boolean; my_response: ResponseStatus | null;
  /** Only for the author: answers waiting for a decision. */
  pending_count: number | null;
}
export interface TeamupDraft { kind: TeamupKind; title: string; details: string; subject: string; slots: number; days: number }
export interface TeamupPatch { details: string; slots: number }
export interface TeamupFilters { query?: string; kind?: TeamupKind | null; mine?: boolean }
export interface TeamupResponse { user_id: string; full_name: string; avatar_url: string | null; branch: string; year: number; note: string; status: ResponseStatus; created_at: string }
export interface TeamupMember { user_id: string; full_name: string; avatar_url: string | null; branch: string; year: number; is_author: boolean }
export interface AdminTeamupReport {
  id: string; reason: string; created_at: string; status: ReportStatus; action: string | null; admin_note: string | null;
  reporter_id: string; reporter_name: string; teamup_id: string; teamup_title: string; teamup_status: 'open' | 'filled' | 'closed' | 'hidden';
  author_id: string; author_name: string; distinct_reporters: number;
}

// ---- Campus events (P4): any student can post an event; others mark going / interested ----
export type EventCategory = 'academic' | 'cultural' | 'sports' | 'tech' | 'club' | 'social' | 'other';
export const EVENT_CATEGORIES: ReadonlyArray<{ id: EventCategory; label: string }> = [
  { id: 'academic', label: 'Academic' }, { id: 'cultural', label: 'Cultural' }, { id: 'sports', label: 'Sports' }, { id: 'tech', label: 'Tech' },
  { id: 'club', label: 'Club' }, { id: 'social', label: 'Social' }, { id: 'other', label: 'Other' },
];
export const EVENT_LIMITS = { title: [4, 80], description: 400, venue: 80, capacityMin: 2, capacityMax: 1000, maxDaysAhead: 90, maxHours: 12, upcomingHosted: 3, createsPerDay: 5, reason: [3, 500] } as const;
export type EventPhase = 'upcoming' | 'live' | 'ended' | 'cancelled';
export type RsvpStatus = 'going' | 'interested' | 'waitlist';
export interface CampusEvent {
  id: string; title: string; description: string; category: EventCategory; venue: string; starts_at: string; ends_at: string | null; capacity: number | null;
  phase: EventPhase; created_at: string; host_id: string; host_name: string; host_avatar: string | null; is_mine: boolean;
  going_count: number; interested_count: number; my_rsvp: RsvpStatus | null;
  /** How many of MY accepted connections are going, and up to 3 of their names. Nobody else's RSVP is shown. */
  friends_going: number; friend_names: string[];
}
/** Host-only counts for an event (never names). */
export interface EventStats { going: number; interested: number; waitlist: number; checked_in: number; capacity: number | null; phase: EventPhase }
/** A moderator-approved club (a circle with the Official badge). */
export interface OfficialClub { id: string; name: string; topic: string; member_count: number }
/** A short notice from a club's owner or moderator, visible to members for 14 days. */
export interface ClubAnnouncement { id: string; body: string; pinned: boolean; created_at: string; author_name: string; can_delete: boolean }
/** One notice on the dashboard, with the club it came from. */
export interface ClubNotice { id: string; circle_id: string; circle_name: string; body: string; pinned: boolean; created_at: string }
export const ANNOUNCE_MAX = 280;
export interface ClubEvent { id: string; title: string; starts_at: string; venue: string; category: EventCategory; going_count: number; capacity: number | null; phase: EventPhase }
/** The path a check-in QR opens: the event page with the code filled in. */
export const checkinPath = (eventId: string, code: string): string => `/events/${eventId}?checkin=${encodeURIComponent(code)}`;
export interface EventDraft { title: string; category: EventCategory; starts_at: string; ends_at: string | null; venue: string; description: string; capacity: number | null }
export interface EventPatch { description: string; venue: string; starts_at: string; ends_at: string | null; capacity: number | null }
export interface EventFilters { query?: string; category?: EventCategory | null; scope?: 'upcoming' | 'going' | 'mine' }
export interface AdminEventReport {
  id: string; reason: string; created_at: string; status: ReportStatus; action: string | null; admin_note: string | null;
  reporter_id: string; reporter_name: string; event_id: string; event_title: string; event_status: 'active' | 'cancelled' | 'hidden';
  host_id: string; host_name: string; distinct_reporters: number;
}

// ---- Boards (P8) ----
export type BoardKind = 'lost' | 'found' | 'ride_offer' | 'ride_need' | 'notes' | 'mentor_offer' | 'mentor_ask' | 'study_now' | 'canteen_split' | 'skill_swap' | 'internship' | 'referral' | 'interview' | 'seeking';
export type BoardGroup = 'campus' | 'rides' | 'study' | 'food' | 'career';
export const BOARD_KINDS: ReadonlyArray<{ id: BoardKind; label: string; group: BoardGroup; subject: boolean; time: boolean }> = [
  { id: 'lost', label: 'Lost', group: 'campus', subject: false, time: false },
  { id: 'found', label: 'Found', group: 'campus', subject: false, time: false },
  { id: 'ride_offer', label: 'Offering a ride', group: 'rides', subject: false, time: true },
  { id: 'ride_need', label: 'Need a ride', group: 'rides', subject: false, time: true },
  { id: 'notes', label: 'Notes to share', group: 'study', subject: true, time: false },
  { id: 'mentor_offer', label: 'Mentor offer', group: 'study', subject: true, time: false },
  { id: 'mentor_ask', label: 'Looking for a mentor', group: 'study', subject: true, time: false },
  { id: 'study_now', label: 'Studying now, join me', group: 'study', subject: true, time: false },
  { id: 'skill_swap', label: 'Skill swap', group: 'study', subject: true, time: false },
  { id: 'canteen_split', label: 'Split a food order', group: 'food', subject: false, time: true },
  { id: 'internship', label: 'Internship or job opening', group: 'career', subject: true, time: false },
  { id: 'referral', label: 'Referral or tip', group: 'career', subject: true, time: false },
  { id: 'interview', label: 'Interview experience', group: 'career', subject: true, time: false },
  { id: 'seeking', label: 'Looking for an internship', group: 'career', subject: true, time: false },
];
export const BOARD_GROUPS: ReadonlyArray<{ id: BoardGroup; label: string }> = [
  { id: 'campus', label: 'Lost & found' }, { id: 'rides', label: 'Rides' }, { id: 'study', label: 'Study & skills' }, { id: 'food', label: 'Canteen' }, { id: 'career', label: 'Internships & placement' },
];
export const BOARD_LIMITS = { title: [4, 80], details: 400, place: 40, subject: 30, openPosts: 3, daysMax: 30, daysDefault: 7, mentorMinYear: 3, reason: [3, 500] } as const;
export type BoardStatus = 'open' | 'closed' | 'expired';
export interface BoardPost {
  id: string; kind: BoardKind; title: string; details: string; place: string; subject: string; when_at: string | null; status: BoardStatus;
  expires_at: string; created_at: string; author_id: string; author_name: string; author_avatar: string | null; author_branch: string; author_year: number; is_mine: boolean;
}
export interface BoardDraft { kind: BoardKind; title: string; details: string; place: string; subject: string; when_at: string | null; days: number }
export interface BoardFilters { query?: string; kind?: BoardKind | null; scope?: 'all' | 'mine' }
export interface AdminBoardReport {
  id: string; reason: string; created_at: string; status: ReportStatus; action: string | null; admin_note: string | null;
  reporter_id: string; reporter_name: string; post_id: string; post_title: string; post_kind: BoardKind; post_status: 'open' | 'closed' | 'hidden';
  author_id: string; author_name: string; distinct_reporters: number;
}

// ---- Message reactions (P8) ----
export type MessageReaction = 'like' | 'love' | 'laugh' | 'wow' | 'thanks';
const cp = (...c: number[]) => String.fromCodePoint(...c);
export const MESSAGE_REACTIONS: ReadonlyArray<{ id: MessageReaction; glyph: string; label: string }> = [
  { id: 'like', glyph: cp(0x1f44d), label: 'Like' }, { id: 'love', glyph: cp(0x2764, 0xfe0f), label: 'Love' }, { id: 'laugh', glyph: cp(0x1f602), label: 'Haha' },
  { id: 'wow', glyph: cp(0x1f62e), label: 'Wow' }, { id: 'thanks', glyph: cp(0x1f64f), label: 'Thanks' },
];
export interface ChatReaction { message_id: string; user_id: string; reaction: MessageReaction }

// ---- Trust (P6) ----
/** What happened to a report I filed. Only open / no action / action taken: never the sanction or the admin's note. */
export interface ReportOutcome {
  kind: 'person' | 'circle' | 'teamup' | 'event'; subject: string; created_at: string; resolved_at: string | null;
  outcome: 'open' | 'no_action' | 'action_taken';
}
/** People connected to both of us (blocked / sanctioned left out): up to 3 shown, plus the total. */
export interface MutualConnections { total: number; people: { user_id: string; full_name: string; avatar_url: string | null }[] }

// ---- Study rooms, timetable, mentor matching ----
export interface StudyRoom {
  id: string; name: string; subject: string; focus_min: 25 | 50; break_min: 5 | 10; started_at: string; ends_at: string;
  host_id: string; host_name: string; host_avatar: string | null; member_count: number; is_member: boolean; is_host: boolean;
}
export interface StudyRoomDraft { name: string; subject: string; focus_min: 25 | 50; break_min: 5 | 10 }
export interface StudyRoomMember { user_id: string; full_name: string; avatar_url: string | null; branch: string; year: number; is_host: boolean; is_me: boolean }
/** Minutes after midnight, multiples of 5, 06:00-22:00; day 0 = Monday ... 6 = Sunday. */
export interface TimetableSlot { day: number; start: number; end: number }
export interface Timetable { share: boolean; slots: TimetableSlot[] }
export interface FreeWindow { day: number; start: number; end: number }
export interface MentorMatch {
  my_post: string; my_kind: 'mentor_offer' | 'mentor_ask'; id: string; title: string; subject: string; details: string; author_id: string; author_name: string;
  author_avatar: string | null; author_branch: string; author_year: number; same_branch: boolean;
}

// ---- Monitoring and insights (moderators) ----
export interface ClientErrorRow {
  fingerprint: string; kind: 'render' | 'error' | 'unhandledrejection'; name: string; message: string; route: string; release: string; components: string[];
  total: number; days_seen: number; first_seen: string; last_seen: string;
}
export interface InsightsDay { day: string; signups: number; connections: number; messages: number; posts: number; reports: number; errors: number }
export interface Insights {
  days: InsightsDay[];
  totals: { students: number; verified: number; connections: number; open_reports: number; errors_today: number };
}

export type FeedbackKind = 'bug' | 'idea' | 'other';
export const FEEDBACK_KINDS: { id: FeedbackKind; label: string }[] = [{ id: 'bug', label: 'Something is broken' }, { id: 'idea', label: 'An idea' }, { id: 'other', label: 'Something else' }];
export const FEEDBACK_MIN = 5;
export const FEEDBACK_MAX = 500;
export interface FeedbackNote { id: string; kind: FeedbackKind; body: string; page: string | null; status: 'new' | 'done'; created_at: string; author_name: string }
