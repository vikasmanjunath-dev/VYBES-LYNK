import type {
  ClientErrorRow, Insights,
  FreeWindow, MentorMatch, StudyRoom, StudyRoomDraft, StudyRoomMember, Timetable, TimetableSlot,
  AccountStatus, AdminAction, AdminBoardReport, AdminCircleReport, AdminEventReport, BoardDraft, BoardFilters, BoardPost, ChatReaction, MessageReaction, CampusEvent, EventDraft, EventFilters, EventPatch, RsvpStatus, AdminReport, AdminTeamupReport, Teamup, TeamupDraft, TeamupFilters, TeamupMember, TeamupPatch, TeamupResponse, BlockedUser, ChatMessage, Circle, CircleAction, CircleDraft, CircleFilters, CircleMember, CirclePatch, CircleRole, Connection, MyPresence, PeopleFilters, PinsResult, PrivatePatch, PrivateSettings,
  AdminAppeal, AdminVerificationRequest, GroupMessage, GroupScope, GroupUnread, MutedUser, SavedFilter, VibeResult, EventStats, OfficialClub, ClubEvent, ClubAnnouncement, ClubNotice, MyAppeal, MutualConnections, MyVerification, VerificationStats, MyMilestones, FeedKind, FeedPost, FeedDraft, AdminFeedPending, AdminFeedReport, OnboardingInput, VerificationLevel, VerificationMethod, Profile, ProfilePatch, ReportCategory, ReportOutcome, SharedContacts, SignUpInput, Suggestion, FeedbackKind, FeedbackNote } from '../types';

export type Unsubscribe = () => void;
export type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'PASSWORD_RECOVERY';

export interface Api {
  mode: 'supabase' | 'demo';

  auth: {
    getUserId(): Promise<string | null>;
    onChange(cb: (userId: string | null, event: AuthEvent) => void): Unsubscribe;
    signUp(input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }>;
    signIn(email: string, password: string): Promise<void>;
    /** Starts the Google OAuth redirect (supabase mode only). */
    signInWithGoogle(): Promise<void>;
    /** Mobile app only: finishes Google sign-in from the deep link the system browser returns to. */
    handleAuthUrl(url: string): Promise<boolean>;
    /** True for a Google account that has not yet finished complete_profile (its profile is hidden until then). */
    needsOnboarding(): Promise<boolean>;
    completeProfile(input: OnboardingInput): Promise<void>;
    signOut(): Promise<void>;
    requestPasswordReset(email: string): Promise<void>;
    updatePassword(password: string): Promise<void>;
    /** Everything held about the signed-in user (right of access), as a plain object. */
    exportMyData(): Promise<Record<string, unknown>>;
    /** Deletes the account and every row that belongs to it. */
    deleteAccount(): Promise<void>;
  };

  profiles: {
    getMine(): Promise<Profile | null>;
    get(id: string): Promise<Profile | null>;
    getMany(ids: string[]): Promise<Profile[]>;
    update(patch: ProfilePatch): Promise<Profile>;
    uploadAvatar(file: File): Promise<string>;
    getPrivate(): Promise<PrivateSettings>;
    updatePrivate(patch: PrivatePatch): Promise<PrivateSettings>;
    search(filters: Partial<PeopleFilters>, page?: { limit: number; offset: number }): Promise<Profile[]>;
    /** Ranked by what you share, with the facts behind the rank (P2). Empty when you share nothing with anyone yet. */
    suggestions(page?: { limit: number; offset: number }): Promise<Suggestion[]>;
    /** Up to 3 people connected to both of us, and how many in total (P6). */
    mutuals(id: string): Promise<MutualConnections>;
  };

  presence: {
    getMine(): Promise<MyPresence>;
    recordConsent(): Promise<void>;
    /** Go live / heartbeat. Returns 'outside_campus' when the position is off campus (nothing is stored). */
    heartbeat(lat: number, lng: number): Promise<'ok' | 'outside_campus'>;
    stop(): Promise<void>;
    setGhost(on: boolean): Promise<void>;
    /** Auto-stop going live after 15, 30, 60, 120 or 240 minutes; null = until I stop. Returns the end time (ISO) or null. */
    setTimer(minutes: number | null): Promise<string | null>;
    /** Lean map pins. `since` = the previous result's asOf (omit for a full snapshot). */
    pins(since?: string | null): Promise<PinsResult>;
    /** People on the map other than me, without downloading them. */
    activeCount(): Promise<number>;
  };

  connections: {
    list(): Promise<Connection[]>;
    send(receiverId: string): Promise<Connection>;
    respond(id: string, accept: boolean): Promise<Connection>;
    cancel(id: string): Promise<void>;
    unconnect(id: string): Promise<void>;
    contacts(otherId: string): Promise<SharedContacts>;
    /** Fires whenever a connection row involving me changes (use as a "refetch" signal). */
    subscribe(cb: () => void): Unsubscribe;
  };

  safety: {
    /** What happened to the reports I filed, newest first (P6). */
    myReports(limit?: number): Promise<ReportOutcome[]>;
    block(id: string): Promise<void>;
    unblock(id: string): Promise<void>;
    listBlocked(): Promise<BlockedUser[]>;
    report(id: string, reason: string, category?: ReportCategory): Promise<void>;
    /** Quiet: you stop seeing their group messages; they are not told. */
    mute(id: string): Promise<void>;
    unmute(id: string): Promise<void>;
    listMuted(): Promise<MutedUser[]>;
  };

  /** Chat for the members of a circle, the people going to an event, or an accepted team-up. */
  groupChat: {
    /** Oldest first. `before` (ISO time) pages backwards. Blocked and muted people are left out. */
    list(scope: GroupScope, id: string, before?: string): Promise<GroupMessage[]>;
    send(scope: GroupScope, id: string, body: string): Promise<void>;
    sendImage(scope: GroupScope, id: string, photo: Blob, caption?: string): Promise<void>;
    /** Your own message, or any message if you run the group (owner, moderator, host, author). */
    remove(messageId: string): Promise<void>;
    report(messageId: string, reason: string): Promise<void>;
    /** Every group I am in with its unread count. */
    unread(): Promise<GroupUnread[]>;
    markRead(scope: GroupScope, id: string): Promise<void>;
    /** Turn push notifications for one group on or off. */
    setNotify(scope: GroupScope, id: string, notify: boolean): Promise<void>;
    /** Fires when someone posts in this group (a "refetch" signal, no content). */
    subscribe(scope: GroupScope, id: string, cb: () => void): Unsubscribe;
  };

  /** Saved people searches. Max 10 per person, name up to 30 characters. */
  savedFilters: {
    list(): Promise<SavedFilter[]>;
    save(name: string, filters: PeopleFilters): Promise<string>;
    remove(id: string): Promise<void>;
  };

  /** The vibe quiz result on a profile. `of` is hidden (null) for blocked or restricted people. */
  vibeResult: {
    mine(): Promise<VibeResult | null>;
    of(userId: string): Promise<VibeResult | null>;
    save(top: string, runnerUp: string | null): Promise<void>;
  };

  /** Private chat photos: a short-lived link for a photo you are allowed to see. */
  media: { url(path: string): Promise<string | null> };

  /** Asking a moderator to look again at a suspension or ban. */
  appeals: {
    mine(): Promise<MyAppeal | null>;
    submit(message: string): Promise<void>;
    adminList(status: 'pending' | 'upheld' | 'reversed' | 'all'): Promise<AdminAppeal[]>;
    /** `reversed` lifts the restriction. */
    adminDecide(id: string, reverse: boolean, note?: string): Promise<void>;
  };

  /** Phone push notifications: the device token is stored so the server can notify this person. */
  push: {
    register(token: string, platform: 'android' | 'ios'): Promise<void>;
    unregister(token: string): Promise<void>;
  };

  chat: {
    /** Oldest first. `before` (ISO time) pages backwards. */
    list(withId: string, before?: string): Promise<ChatMessage[]>;
    send(toId: string, body: string): Promise<ChatMessage>;
    /** A photo (already prepared with prepareChatPhoto). */
    sendImage(toId: string, photo: Blob, caption?: string): Promise<ChatMessage>;
    markRead(withId: string): Promise<void>;
    /** sender id -> number of unread messages */
    unreadCounts(): Promise<Record<string, number>>;
    /** Fires when messages change (use as a "refetch" signal). */
    subscribe(cb: () => void): Unsubscribe;
    /** `null` removes my reaction. One reaction per person per message; connected, unblocked people only. */
    react(messageId: string, reaction: MessageReaction | null): Promise<void>;
    /** Everyone's reactions in my chat with this person. */
    reactions(withId: string): Promise<ChatReaction[]>;
    /** Report one message from the other person. The quoted text goes to moderators with the report. */
    reportMessage(messageId: string, reason: string, category?: ReportCategory): Promise<void>;
  };

  boards: {
    list(filters?: BoardFilters, page?: { limit: number; offset: number }): Promise<BoardPost[]>;
    get(id: string): Promise<BoardPost | null>;
    create(draft: BoardDraft): Promise<string>;
    /** Author. `closed=false` reopens a post that has not expired. */
    close(id: string, closed?: boolean): Promise<void>;
    report(id: string, reason: string): Promise<void>;
    /** Upvote counts for notes (counts only, nobody learns who voted). Posts that are not notes or not visible are absent. */
    votes(ids: string[]): Promise<Record<string, { votes: number; mine: boolean }>>;
    /** Upvote (or take it back) on someone else's note. */
    vote(id: string, on: boolean): Promise<void>;
    /** Photo paths of lost / found posts (id -> path). */
    photos(ids: string[]): Promise<Record<string, string>>;
    /** Author of a lost / found post: attach a prepared JPEG (replaces the old one). */
    setPhoto(id: string, photo: Blob): Promise<void>;
    removePhoto(id: string): Promise<void>;
    /** Short-lived link to a board photo you are allowed to see. */
    photoUrl(path: string): Promise<string | null>;
    /** Open mentor offers / asks on the same subject as my own open mentor posts. */
    mentorMatches(): Promise<MentorMatch[]>;
  };

  circles: {
    list(filters?: CircleFilters, page?: { limit: number; offset: number }): Promise<Circle[]>;
    get(id: string): Promise<Circle | null>;
    create(draft: CircleDraft): Promise<string>;
    join(id: string): Promise<void>;
    leave(id: string): Promise<void>;
    /** Owner or moderator. Only the owner can change the topic. */
    update(id: string, patch: CirclePatch): Promise<void>;
    /** Members only. People you have a block with are left out. */
    members(id: string): Promise<CircleMember[]>;
    /** Owner or moderator (a moderator cannot remove another moderator). `ban` stops them rejoining. */
    removeMember(id: string, userId: string, ban?: boolean): Promise<void>;
    setRole(id: string, userId: string, role: Exclude<CircleRole, 'owner'>): Promise<void>;
    report(id: string, reason: string): Promise<void>;
  };

  teamups: {
    list(filters?: TeamupFilters, page?: { limit: number; offset: number }): Promise<Teamup[]>;
    get(id: string): Promise<Teamup | null>;
    create(draft: TeamupDraft): Promise<string>;
    /** Author. Places can never drop below the people already accepted. */
    update(id: string, patch: TeamupPatch): Promise<void>;
    /** Author. `closed=false` reopens a post that has not expired. */
    close(id: string, closed?: boolean): Promise<void>;
    respond(id: string, note: string): Promise<void>;
    withdraw(id: string): Promise<void>;
    /** Author only. */
    responses(id: string): Promise<TeamupResponse[]>;
    decide(id: string, userId: string, accept: boolean): Promise<void>;
    /** The author and accepted people only. */
    team(id: string): Promise<TeamupMember[]>;
    report(id: string, reason: string): Promise<void>;
  };

  events: {
    list(filters?: EventFilters, page?: { limit: number; offset: number }): Promise<CampusEvent[]>;
    get(id: string): Promise<CampusEvent | null>;
    create(draft: EventDraft): Promise<string>;
    /** Host. Capacity never drops below the people already going. */
    update(id: string, patch: EventPatch): Promise<void>;
    /** Host. `cancelled=false` brings an upcoming event back. */
    cancel(id: string, cancelled?: boolean): Promise<void>;
    /** `null` removes my RSVP. Your accepted connections can see that you are going. */
    rsvp(id: string, status: RsvpStatus | null): Promise<void>;
    report(id: string, reason: string): Promise<void>;
    /** My place in the queue (1 = next) or null. */
    waitlistPosition(id: string): Promise<number | null>;
    /** Host only: the code the QR carries. */
    checkinCode(id: string): Promise<string>;
    /** Going guests check in from an hour before the start to an hour after the end. Returns when. */
    checkin(id: string, code: string): Promise<string>;
    /** Host only: counts, never names. */
    stats(id: string): Promise<EventStats>;
    /** Host who owns or moderates an official club puts the event on its page; `null` removes it. */
    setClub(id: string, circleId: string | null): Promise<void>;
    /** Club (if any) of each event. */
    clubsOf(ids: string[]): Promise<Record<string, { id: string; name: string }>>;
  };

  /** Official club pages: moderator-approved circles with their own events. */
  clubs: {
    official(): Promise<OfficialClub[]>;
    events(circleId: string): Promise<ClubEvent[]>;
    /** Members only: pinned first, then newest. Notices expire after 14 days. */
    announcements(circleId: string): Promise<ClubAnnouncement[]>;
    /** Owner or moderator of an official club. Max 3 a day; no links or contact details; one pinned at a time. */
    announce(circleId: string, body: string, pinned?: boolean): Promise<string>;
    deleteAnnouncement(id: string): Promise<void>;
    /** Latest notices (max 5, pinned first) from the official clubs I am in. */
    noticeFeed(): Promise<ClubNotice[]>;
    /** Moderators only. */
    setOfficial(circleId: string, on: boolean): Promise<void>;
  };

  /** Feedback to the team (5 a day). Moderators read and close. */
  feedback: {
    send(kind: FeedbackKind, body: string, page?: string): Promise<void>;
    adminList(status: 'new' | 'done'): Promise<FeedbackNote[]>;
    adminDone(id: string): Promise<void>;
  };

  /** Campus feed: stories (24 h), anonymous moderated confessions, polls. */
  feed: {
    /** False while the owner keeps the anonymous feed off (D-108). */
    enabled(): Promise<boolean>;
    list(kind?: FeedKind, page?: { limit: number; offset: number }): Promise<FeedPost[]>;
    post(draft: FeedDraft): Promise<string>;
    vote(id: string, option: number): Promise<void>;
    heart(id: string, on: boolean): Promise<void>;
    remove(id: string): Promise<void>;
    report(id: string, reason: string): Promise<void>;
    /** Moderators: confessions waiting for a check (text only, no author). */
    adminPending(): Promise<AdminFeedPending[]>;
    adminDecide(id: string, approve: boolean, note?: string): Promise<void>;
    adminReports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminFeedReport[]>;
    adminAct(reportId: string, action: 'dismiss' | 'hide' | 'restore', note?: string): Promise<void>;
    /** Moderators: who wrote a REPORTED confession. Needs a written reason and is logged. */
    adminReveal(postId: string, note: string): Promise<{ author_id: string; author_name: string }>;
  };

  /** Shared-timer study rooms (max 12 people, one room at a time). */
  study: {
    rooms(): Promise<StudyRoom[]>;
    create(d: StudyRoomDraft): Promise<string>;
    join(id: string): Promise<void>;
    leave(id: string): Promise<void>;
    close(id: string): Promise<void>;
    members(id: string): Promise<StudyRoomMember[]>;
  };

  /** My classes stay private; a connection who shares gets only the windows where both of us are free. */
  timetable: {
    get(): Promise<Timetable>;
    save(slots: TimetableSlot[]): Promise<void>;
    setShare(on: boolean): Promise<void>;
    overlap(otherId: string): Promise<FreeWindow[]>;
  };

  /** Scrubbed crash reports (no user id) and per-day counts, for moderators. */
  monitor: {
    /** Signed-in clients only; failures are ignored by the caller. */
    report(r: { kind: 'render' | 'error' | 'unhandledrejection'; name: string; message: string; route: string; release: string; components: string[] }): Promise<void>;
    errors(days?: number): Promise<ClientErrorRow[]>;
    insights(days?: number): Promise<Insights>;
  };

  milestones: {
    /** My own numbers only. */
    mine(): Promise<MyMilestones>;
  };

  verification: {
    mine(): Promise<MyVerification>;
    /** Verification level of other people (red "!" when 'none'). Missing ids are simply absent. */
    statusOf(ids: string[]): Promise<Record<string, VerificationLevel>>;
    /** Students who joined without a USN add it later. */
    setUsn(usn: string): Promise<void>;
    /** "Ask a moderator" (answered within the published response time). */
    request(method: VerificationMethod, note?: string): Promise<void>;
    /** Sends a confirmation link to a college address; the account verifies by itself once it is clicked. */
    startCollegeEmail(email: string): Promise<void>;
    /** "Ask a moderator" with a photo of my college ID card. The photo is deleted as soon as a moderator decides. */
    requestWithId(photo: Blob, note?: string): Promise<void>;
    /** Take my waiting request back; its photo is deleted. */
    cancelRequest(): Promise<void>;
    adminRequests(status: 'pending' | 'approved' | 'rejected' | 'all'): Promise<AdminVerificationRequest[]>;
    adminDecide(id: string, approve: boolean, note?: string): Promise<void>;
    /** Moderators only: a short-lived link to the ID photo of a waiting request. Opening it is logged. */
    adminPhoto(id: string): Promise<string | null>;
    adminStats(slaHours: number): Promise<VerificationStats>;
  };

  moderation: {
    boardReports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminBoardReport[]>;
    actBoard(reportId: string, action: CircleAction, note?: string): Promise<void>;
    eventReports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminEventReport[]>;
    actEvent(reportId: string, action: CircleAction, note?: string): Promise<void>;
    teamupReports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminTeamupReport[]>;
    actTeamup(reportId: string, action: CircleAction, note?: string): Promise<void>;
    circleReports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminCircleReport[]>;
    actCircle(reportId: string, action: CircleAction, note?: string): Promise<void>;
    myStatus(): Promise<AccountStatus>;
    ackWarning(): Promise<void>;
    amIAdmin(): Promise<boolean>;
    reports(status: 'open' | 'dismissed' | 'actioned' | 'all'): Promise<AdminReport[]>;
    /** Chat photos attached to open reports; a moderator may open exactly these. */
    /** path is null once the 90-day hold has passed. */
      reportPhotos(ids: string[]): Promise<{ report_id: string; path: string | null; note: string | null }[]>;
    act(reportId: string, action: AdminAction, opts?: { days?: number; note?: string }): Promise<void>;
  };
}
