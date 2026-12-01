import type { MyMilestones } from './types';

export interface Badge {
  id: string; label: string; hint: string; earned: boolean;
  /** For badges earned by count: how far along. */
  progress?: { have: number; need: number };
}

const counted = (id: string, label: string, hint: string, have: number, need: number): Badge =>
  ({ id, label, hint, earned: have >= need, progress: { have: Math.min(have, need), need } });

/** Private milestones, derived from your own activity. Nobody else sees them and they are never ranked. */
export function badgesFor(f: MyMilestones): Badge[] {
  return [
    { id: 'verified', label: 'Verified student', hint: 'Prove you study here', earned: f.verified },
    { id: 'filled', label: 'Complete profile', hint: 'Add a bio, 3 interests and a vibe', earned: f.filled },
    { id: 'vibe', label: 'Found my vibe', hint: 'Take the vibe quiz', earned: f.vibe_done },
    counted('first', 'First connection', 'Connect with one person', f.connections, 1),
    counted('five', 'Circle of five', 'Reach 5 connections', f.connections, 5),
    counted('connector', 'Connector', 'Reach 15 connections', f.connections, 15),
    counted('campus', 'Campus connector', 'Reach 30 connections', f.connections, 30),
    counted('joiner', 'Joined a circle', 'Join an interest circle', f.circles, 1),
    counted('regular', 'Circle regular', 'Be in 3 circles', f.circles, 3),
    counted('goer', 'Show-up', 'Say you are going to an event', f.going, 1),
    counted('checkin', 'Checked in', 'Check in at an event', f.checked_in, 1),
    counted('loyal', 'Regular at events', 'Check in at 5 events', f.checked_in, 5),
    counted('host', 'Event host', 'Host an event', f.hosted, 1),
    counted('host3', 'Seasoned host', 'Host 3 events', f.hosted, 3),
  ];
}

export const EMPTY_MILESTONES: MyMilestones = { connections: 0, circles: 0, hosted: 0, going: 0, checked_in: 0, vibe_done: false, verified: false, filled: false };
