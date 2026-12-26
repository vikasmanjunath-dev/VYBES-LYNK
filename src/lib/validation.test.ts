import { describe, expect, it } from 'vitest';
import { cleanInterests, validateEmail, validateOnboarding, validatePassword, validateProfileText, validateSignUp, validateUsn } from './validation';
import { MAX_BIO as BIO_LIMIT, VIBES as KNOWN_VIBES } from '../config/options';
import { boundsFromCenter } from '../config/campus';
import { insideBounds, roundCoord } from './geo';

const good = {
  fullName: 'Aarav Sharma', email: 'aarav@college.edu', usn: '1ms21cs001', branch: 'CSE', course: 'B.E.',
  year: 2, age: 19, password: 'Passw0rd!', acceptedTerms: true,
};

describe('sign-up validation', () => {
  it('accepts only the years the form offers', () => {
    expect(validateSignUp({ ...good, year: 5 })).toEqual({});
    expect(validateSignUp({ ...good, year: 6 }).year).toBeDefined();
  });
  it('accepts a valid sign-up', () => expect(validateSignUp(good)).toEqual({}));
  it('checks the college email domain', () => {
    expect(validateEmail('x@gmail.com', ['college.edu'])).toMatch(/college email/i);
    expect(validateEmail('x@COLLEGE.edu', ['college.edu'])).toBeNull();
    expect(validateEmail('Vip@Gmail.com', ['college.edu'], ['vip@gmail.com'])).toBeNull();
    expect(validateEmail('other@gmail.com', ['college.edu'], ['vip@gmail.com'])).toMatch(/college email/i);
    expect(validateEmail('x@anything.org', [])).toBeNull(); // empty list = any domain
    expect(validateEmail('not-an-email', [])).not.toBeNull();
  });
  it('checks the USN format (case-insensitive input)', () => {
    expect(validateUsn('1MS21CS001')).toBeNull();
    expect(validateUsn(' 1ms21cs001 ')).toBeNull();
    expect(validateUsn('1MS21CS01')).not.toBeNull();
    expect(validateUsn('ABC')).not.toBeNull();
    expect(validateUsn('')).not.toBeNull();
  });
  it('enforces password basics', () => {
    expect(validatePassword('short1')).not.toBeNull();
    expect(validatePassword('onlyletters')).not.toBeNull();
    expect(validatePassword('Passw0rd!')).toBeNull();
  });
  it('reports every bad field', () => {
    const errs = validateSignUp({ ...good, fullName: 'A', email: 'x@gmail.com', usn: 'bad', branch: '', age: 12, year: 9, acceptedTerms: false });
    expect(Object.keys(errs).sort()).toEqual(['acceptedTerms', 'age', 'branch', 'email', 'fullName', 'usn', 'year']);
  });
  it('requires 18+', () => {
    expect(validateSignUp({ ...good, age: 17 }).age).toBeDefined();
    expect(validateSignUp({ ...good, age: 18 }).age).toBeUndefined();
    expect(validateSignUp({ ...good, age: 61 }).age).toBeDefined();
  });
  it('requires accepting the terms', () => {
    expect(validateSignUp({ ...good, acceptedTerms: false }).acceptedTerms).toBeDefined();
  });
});

describe('interests', () => {
  it('trims, lower-cases, de-duplicates and caps at 10', () => {
    expect(cleanInterests(['  Chess ', 'chess', 'Rock  Climbing'])).toEqual(['chess', 'rock climbing']);
    expect(cleanInterests(Array.from({ length: 15 }, (_, i) => `t${i}`))).toHaveLength(10);
  });
});

describe('campus geometry', () => {
  const b = boundsFromCenter(12.825089, 77.515091, 300);
  it('builds the same box as the SQL default', () => {
    expect(b).toEqual({ south: 12.8224, west: 77.5123, north: 12.8278, east: 77.5179 });
  });
  it('tests boundary membership', () => {
    expect(insideBounds(12.825089, 77.515091, b)).toBe(true);
    expect(insideBounds(13.5, 77.515091, b)).toBe(false);
    expect(insideBounds(12.825089, 77.7, b)).toBe(false);
  });
  it('rounds to 4 decimals (~10 m)', () => {
    expect(roundCoord(12.825134)).toBe(12.8251);
    expect(roundCoord(77.515178)).toBe(77.5152);
  });
});


describe('validateProfileText boundaries (mutation survivors)', () => {
  it('accepts a bio exactly at the limit and rejects one over it', () => {
    expect(validateProfileText({ bio: 'x'.repeat(BIO_LIMIT), interests: [], vibes: [] })).toBeNull();
    expect(validateProfileText({ bio: 'x'.repeat(BIO_LIMIT + 1), interests: [], vibes: [] })).toMatch(/Bio/);
  });
  it('rejects unknown vibes but accepts every known one', () => {
    expect(validateProfileText({ bio: '', interests: [], vibes: ['Not A Vibe'] })).toBe('Unknown vibe.');
    expect(validateProfileText({ bio: '', interests: [], vibes: [KNOWN_VIBES[0]] })).toBeNull();
  });
});

describe('validateOnboarding', () => {
  const ok = { fullName: 'Asha Rao', usn: '1MS21CS001', branch: 'CSE', course: 'B.E.', year: 2, age: 20, acceptedTerms: true };
  it('accepts a complete form', () => expect(validateOnboarding(ok)).toEqual({}));
  it('rejects under-18, bad USN, missing terms and empty selects', () => {
    const e = validateOnboarding({ ...ok, age: 17, usn: 'x', acceptedTerms: false, branch: '', course: '', year: 0, fullName: 'A' });
    expect(Object.keys(e).sort()).toEqual(['acceptedTerms', 'age', 'branch', 'course', 'fullName', 'usn', 'year']);
  });
});

describe('no-USN sign-up', () => {
  const base = { fullName: 'Asha Rao', email: 'a@college.edu', usn: '', branch: 'CSE', course: 'B.E.', year: 1, age: 18, password: 'abcdef12', acceptedTerms: true, noUsn: true };
  it('lets a first-year skip the USN', () => { expect(validateSignUp(base).usn).toBeUndefined(); });
  it('does not let other years skip it', () => { expect(validateSignUp({ ...base, year: 2 }).usn).toBeTruthy(); });
});
