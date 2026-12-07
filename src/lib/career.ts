import { feedUnsafe } from './text';

/** Pay-to-apply and chat-app wording that real placement offices never use. Same pattern as private.career_scam in the database. */
const SCAM = /((registration|processing|security|training|joining|refundable|application|kit)\s*(fee|fees|deposit|charge|charges)|\bpay\b.{0,24}(rs\.?|inr|₹|\d{3,})|whatsapp|telegram|guaranteed\s+(job|placement|selection)|\baadhaar|\botp\b|work\s*from\s*home.{0,30}earn|\bearn\s+(rs|₹|\d))/i;
export const CAREER_KINDS: ReadonlySet<string> = new Set(['internship', 'referral', 'interview', 'seeking']);
export const isCareerKind = (k: string): boolean => CAREER_KINDS.has(k);
export const careerScam = (t: string): boolean => SCAM.test(t);
/** Why a career post would be refused, or null. */
export function careerProblem(parts: string[]): 'contact_info' | 'scam_risk' | null {
  const t = parts.join(' ');
  return feedUnsafe(t) ? 'contact_info' : careerScam(t) ? 'scam_risk' : null;
}
export const CAREER_SAFETY = 'Never pay to apply. Real companies and our placement office do not ask for fees, deposits or OTPs. Keep links and phone numbers out of posts and message through Connect.';
