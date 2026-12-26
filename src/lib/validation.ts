import { YEARS } from '../config/options';
import { CAMPUS } from '../config/campus';
import { MAX_BIO, MIN_AGE, MAX_AGE, MAX_INTERESTS, MAX_INTEREST_LEN, MAX_VIBES, VIBES } from '../config/options';
import type { OnboardingInput, SignUpInput } from './types';
import { normalizeTag } from './filters';

export function normalizeUsn(usn: string): string {
  return usn.trim().toUpperCase();
}

export function validateEmail(email: string, domains: readonly string[] = CAMPUS.allowedEmailDomains, extra: readonly string[] = CAMPUS.allowedExtraEmails): string | null {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Enter a valid email address.';
  const domain = e.split('@')[1] ?? '';
  if (domains.length && !domains.includes(domain) && !extra.includes(e)) {
    return `Use your college email (@${domains.join(' or @')}).`;
  }
  return null;
}

export function validateUsn(usn: string, re: RegExp = CAMPUS.usnRegex): string | null {
  const u = normalizeUsn(usn);
  if (!u) return 'Enter your USN.';
  if (!re.test(u)) return 'That USN format is not valid (example: 1MS21CS001).';
  return null;
}

export function validatePassword(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Include at least one letter and one number.';
  return null;
}

export type SignUpErrors = Partial<Record<keyof SignUpInput, string>>;

export function validateSignUp(i: SignUpInput): SignUpErrors {
  const errs: SignUpErrors = {};
  const name = i.fullName.trim();
  if (name.length < 2 || name.length > 80) errs.fullName = 'Enter your full name.';
  const e = validateEmail(i.email);
  if (e) errs.email = e;
  const u = i.noUsn ? (i.year === 1 ? null : 'Only first-years can skip the USN.') : validateUsn(i.usn);
  if (u) errs.usn = u;
  if (!i.branch) errs.branch = 'Pick your branch.';
  if (!i.course) errs.course = 'Pick your course.';
  if (!Number.isInteger(i.year) || i.year < 1 || i.year > YEARS.length) errs.year = 'Pick your year.';
  if (!Number.isInteger(i.age) || i.age < MIN_AGE || i.age > MAX_AGE) errs.age = `You must be ${MIN_AGE} or older (max ${MAX_AGE}).`;
  if (!i.acceptedTerms) errs.acceptedTerms = 'Please accept the Terms and Privacy Policy.';
  const p = validatePassword(i.password);
  if (p) errs.password = p;
  return errs;
}

export type OnboardingErrors = Partial<Record<'fullName' | 'usn' | 'branch' | 'course' | 'year' | 'age' | 'acceptedTerms', string>>;

export function validateOnboarding(i: OnboardingInput): OnboardingErrors {
  const errs: OnboardingErrors = {};
  const name = i.fullName.trim();
  if (name.length < 2 || name.length > 80) errs.fullName = 'Enter your full name.';
  const u = i.noUsn ? (i.year === 1 ? null : 'Only first-years can skip the USN.') : validateUsn(i.usn);
  if (u) errs.usn = u;
  if (!i.branch) errs.branch = 'Pick your branch.';
  if (!i.course) errs.course = 'Pick your course.';
  if (!Number.isInteger(i.year) || i.year < 1 || i.year > YEARS.length) errs.year = 'Pick your year.';
  if (!Number.isInteger(i.age) || i.age < MIN_AGE || i.age > MAX_AGE) errs.age = `You must be ${MIN_AGE} or older (max ${MAX_AGE}).`;
  if (!i.acceptedTerms) errs.acceptedTerms = 'Please accept the Terms and Privacy Policy.';
  return errs;
}

export function validateProfileText(p: { bio: string; interests: string[]; vibes: string[] }): string | null {
  if (p.bio.length > MAX_BIO) return `Bio can be at most ${MAX_BIO} characters.`;
  if (p.interests.length > MAX_INTERESTS) return `Pick at most ${MAX_INTERESTS} interests.`;
  if (p.interests.some((t) => t.length < 1 || t.length > MAX_INTEREST_LEN)) return 'An interest is too long.';
  if (p.vibes.length > MAX_VIBES) return `Pick at most ${MAX_VIBES} vibes.`;
  if (p.vibes.some((v) => !(VIBES as readonly string[]).includes(v))) return 'Unknown vibe.';
  return null;
}

export function cleanInterests(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const t = normalizeTag(raw).slice(0, MAX_INTEREST_LEN);
    if (t && !seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out.slice(0, MAX_INTERESTS);
}
