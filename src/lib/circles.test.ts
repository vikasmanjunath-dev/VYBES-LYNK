import { describe, expect, it } from 'vitest';
import { canManage, formatMeet, fromLocalInput, meetIsPast, meetWindow, roleLabel, toLocalInput, topicLabel, validateCircleDraft } from './circles';

describe('circle helpers', () => {
  it('topicLabel falls back to Other for unknown ids', () => {
    expect(topicLabel('tech')).not.toBe('Other');
    expect(topicLabel('nope')).toBe('Other');
  });
  it('validateCircleDraft mirrors the server limits', () => {
    expect(validateCircleDraft({ name: 'A', description: '', topic: 'other' }).name).toBeTruthy();
    expect(validateCircleDraft({ name: 'Ab', description: '', topic: 'other' }).name).toBeUndefined();
    expect(validateCircleDraft({ name: 'x'.repeat(41), description: '', topic: 'other' }).name).toBeTruthy();
    expect(validateCircleDraft({ name: '  \u200b  ', description: '', topic: 'other' }).name).toBeTruthy();
    expect(validateCircleDraft({ name: 'Chess', description: 'd'.repeat(281), topic: 'other' }).description).toBeTruthy();
    expect(validateCircleDraft({ name: 'Chess', description: 'd'.repeat(280), topic: 'other' })).toEqual({});
  });
  it('datetime-local conversion round-trips and rejects junk', () => {
    const iso = '2027-03-04T10:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput(null)).toBe('');
    expect(toLocalInput('garbage')).toBe('');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('garbage')).toBeNull();
  });
  it('meetWindow spans -1 h to +90 d', () => {
    const now = Date.UTC(2027, 0, 10, 12, 0, 0);
    const w = meetWindow(now);
    const min = new Date(w.min).getTime(); const max = new Date(w.max).getTime();
    expect(Math.round((now - min) / 60000)).toBe(60);
    expect(Math.round((max - now) / 86400000)).toBe(90);
  });
  it('formatMeet and meetIsPast', () => {
    expect(formatMeet(null)).toBeNull();
    expect(formatMeet('garbage')).toBeNull();
    expect(formatMeet('2027-03-04T10:30:00.000Z')).toMatch(/\d/);
    const now = Date.now();
    expect(meetIsPast(null, now)).toBe(false);
    expect(meetIsPast(new Date(now - 30 * 60000).toISOString(), now)).toBe(false);
    expect(meetIsPast(new Date(now - 2 * 3600000).toISOString(), now)).toBe(true);
  });
  it('roles', () => {
    expect(roleLabel('owner')).toBe('Owner');
    expect(roleLabel('mod')).toBe('Moderator');
    expect(roleLabel('member')).toBe('Member');
    expect(canManage('owner')).toBe(true);
    expect(canManage('mod')).toBe(true);
    expect(canManage('member')).toBe(false);
    expect(canManage(null)).toBe(false);
  });
});
