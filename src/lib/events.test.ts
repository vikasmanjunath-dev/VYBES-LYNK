import { describe, expect, it } from 'vitest';
import { categoryLabel, friendsText, fromLocalInput, goingText, hasErrors, isFull, phaseBadge, rsvpState, startingSoon, startsInText, toLocalInput, validateEventForm, whenText } from './events';

const H = 3600_000;
const NOW = new Date('2026-11-11T10:00:00').getTime();
const form = (o: Partial<Record<string, string>> = {}) => ({ title: 'Open mic', venue: '', description: '', starts: toLocalInput(new Date(NOW + 24 * H).toISOString()), ends: '', capacity: '', ...o });

describe('local datetime helpers', () => {
  it('round-trips and rejects junk', () => {
    const iso = new Date(NOW).toISOString();
    expect(fromLocalInput(toLocalInput(iso))).toBe(new Date(new Date(iso).setSeconds(0, 0)).toISOString());
    expect(toLocalInput(null)).toBe('');
    expect(toLocalInput('junk')).toBe('');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('junk')).toBeNull();
  });
});

describe('validateEventForm', () => {
  it('accepts a good form', () => expect(hasErrors(validateEventForm(form(), NOW))).toBe(false));
  it('checks title, venue, details', () => {
    expect(validateEventForm(form({ title: 'abc' }), NOW).title).toBeTruthy();
    expect(validateEventForm(form({ title: 'x'.repeat(81) }), NOW).title).toBeTruthy();
    expect(validateEventForm(form({ venue: 'v'.repeat(81) }), NOW).venue).toBeTruthy();
    expect(validateEventForm(form({ description: 'd'.repeat(401) }), NOW).description).toBeTruthy();
  });
  it('checks the time window and length', () => {
    expect(validateEventForm(form({ starts: '' }), NOW).starts).toBeTruthy();
    expect(validateEventForm(form({ starts: toLocalInput(new Date(NOW - 2 * H).toISOString()) }), NOW).starts).toBeTruthy();
    expect(validateEventForm(form({ starts: toLocalInput(new Date(NOW + 91 * 24 * H).toISOString()) }), NOW).starts).toBeTruthy();
    const s = new Date(NOW + 24 * H).getTime();
    expect(validateEventForm(form({ ends: toLocalInput(new Date(s - H).toISOString()) }), NOW).ends).toBeTruthy();
    expect(validateEventForm(form({ ends: toLocalInput(new Date(s + 13 * H).toISOString()) }), NOW).ends).toBeTruthy();
    expect(validateEventForm(form({ ends: toLocalInput(new Date(s + 3 * H).toISOString()) }), NOW).ends).toBeUndefined();
  });
  it('checks capacity against the limits and the people already going', () => {
    expect(validateEventForm(form({ capacity: '1' }), NOW).capacity).toBeTruthy();
    expect(validateEventForm(form({ capacity: '1001' }), NOW).capacity).toBeTruthy();
    expect(validateEventForm(form({ capacity: '2.5' }), NOW).capacity).toBeTruthy();
    expect(validateEventForm(form({ capacity: '5' }), NOW, 8).capacity).toBeTruthy();
    expect(validateEventForm(form({ capacity: '8' }), NOW, 8).capacity).toBeUndefined();
  });
});

describe('text helpers', () => {
  const base = { id: 'e', title: 't', description: '', category: 'tech' as const, venue: '', starts_at: new Date(NOW).toISOString(), ends_at: null, capacity: null as number | null,
    phase: 'upcoming' as const, created_at: '', host_id: 'h', host_name: 'H', host_avatar: null, is_mine: false, going_count: 0, interested_count: 0, my_rsvp: null, friends_going: 0, friend_names: [] as string[] };
  it('labels and counts', () => {
    expect(categoryLabel('tech')).toBe('Tech');
    expect(categoryLabel('zzz')).toBe('Event');
    expect(goingText({ going_count: 3, capacity: null })).toBe('3 going');
    expect(goingText({ going_count: 3, capacity: 10 })).toBe('3 of 10 going');
    expect(isFull({ going_count: 10, capacity: 10, my_rsvp: null })).toBe(true);
    expect(isFull({ going_count: 10, capacity: 10, my_rsvp: 'going' })).toBe(false);
    expect(isFull({ going_count: 10, capacity: null, my_rsvp: null })).toBe(false);
  });
  it('words who is going without leaking anyone else', () => {
    expect(friendsText({ friends_going: 0, friend_names: [] })).toBeNull();
    expect(friendsText({ friends_going: 1, friend_names: ['Fay Friend'] })).toBe('Fay is going');
    expect(friendsText({ friends_going: 2, friend_names: ['Fay Friend', 'Gus Guest'] })).toBe('Fay and Gus are going');
    expect(friendsText({ friends_going: 3, friend_names: ['Fay Friend', 'Gus Guest', 'Al B'] })).toBe('Fay, Gus and 1 other you know are going');
    expect(friendsText({ friends_going: 5, friend_names: ['Fay Friend', 'Gus Guest', 'Al B'] })).toBe('Fay, Gus and 3 others you know are going');
  });
  it('shows when', () => {
    expect(whenText(base)).toMatch(/\d/);
    const same = whenText({ starts_at: base.starts_at, ends_at: new Date(NOW + 2 * H).toISOString() });
    expect(same).toContain(' to ');
    const next = whenText({ starts_at: base.starts_at, ends_at: new Date(NOW + 30 * H).toISOString() });
    expect(next.split(' to ')[1]!.length).toBeGreaterThan(same.split(' to ')[1]!.length);
    expect(whenText({ starts_at: base.starts_at, ends_at: new Date(NOW + 2 * H).toISOString() }, 'kn-IN', ' – ')).toMatch(/[\u0C80-\u0CFF].* – /);
    expect(whenText({ starts_at: 'junk', ends_at: null })).toBe('');
  });
  it('decides state and badge', () => {
    expect(rsvpState({ is_mine: true, phase: 'ended', my_rsvp: null })).toBe('mine');
    expect(rsvpState({ is_mine: false, phase: 'cancelled', my_rsvp: null })).toBe('cancelled');
    expect(rsvpState({ is_mine: false, phase: 'ended', my_rsvp: null })).toBe('ended');
    expect(rsvpState({ is_mine: false, phase: 'live', my_rsvp: null })).toBe('open');
    expect(phaseBadge({ phase: 'cancelled', is_mine: false, my_rsvp: null })).toBe('Cancelled');
    expect(phaseBadge({ phase: 'live', is_mine: false, my_rsvp: null })).toBe('Happening now');
    expect(phaseBadge({ phase: 'ended', is_mine: false, my_rsvp: null })).toBe('Ended');
    expect(phaseBadge({ phase: 'upcoming', is_mine: true, my_rsvp: null })).toBe('You host');
    expect(phaseBadge({ phase: 'upcoming', is_mine: false, my_rsvp: 'going' })).toBe("You're going");
    expect(phaseBadge({ phase: 'upcoming', is_mine: false, my_rsvp: 'interested' })).toBe('Interested');
    expect(phaseBadge({ phase: 'upcoming', is_mine: false, my_rsvp: null })).toBeNull();
  });
});

describe('startingSoon', () => {
  const now = Date.parse('2026-11-23T10:00:00Z');
  const ev = (mins: number, over: Partial<{ phase: 'upcoming' | 'live' | 'ended' | 'cancelled'; my_rsvp: 'going' | 'interested' | null }> = {}) =>
    ({ starts_at: new Date(now + mins * 60_000).toISOString(), phase: 'upcoming' as const, my_rsvp: 'going' as const, ...over });
  it('lists going events within 3 hours and live ones, soonest first', () => {
    const r = startingSoon([ev(120), ev(30), ev(-20, { phase: 'live' }), ev(240), ev(10, { my_rsvp: 'interested' }), ev(15, { phase: 'cancelled' })], now);
    expect(r.map((e) => Math.round((Date.parse(e.starts_at) - now) / 60_000))).toEqual([-20, 30, 120]);
  });
  it('words the countdown', () => {
    expect(startsInText(ev(0).starts_at, 'live', now)).toBe('On now');
    expect(startsInText(ev(20).starts_at, 'upcoming', now)).toBe('in 20 min');
    expect(startsInText(ev(125).starts_at, 'upcoming', now)).toBe('in 2 h 5 min');
    expect(startsInText(ev(60).starts_at, 'upcoming', now)).toBe('in 1 h');
  });
});

describe('editing an event that is already running', () => {
  it('keeps its unchanged start, but does not let the start move into the past', () => {
    const started = new Date(NOW - 2 * H).toISOString();
    expect(validateEventForm(form({ starts: toLocalInput(started) }), NOW, 0, started).starts).toBeUndefined();
    expect(validateEventForm(form({ starts: toLocalInput(new Date(NOW - 3 * H).toISOString()) }), NOW, 0, started).starts).toBeTruthy();
  });
});
