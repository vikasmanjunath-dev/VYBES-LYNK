import { translate, type Key, type Lang } from './i18n';

/** The validators in lib write English; this finds the same sentence in the chosen language. Unknown text passes through. */
const PATTERNS: [RegExp, Key][] = [
  [/^Use (\d+)-(\d+) characters\.$/, 'v.use'],
  [/^At most (\d+) characters\.$/, 'v.atMost'],
  [/^Choose (\d+)-(\d+)\.$/, 'v.choose'],
  [/^Leave empty for no limit, or (\d+)-(\d+)\.$/, 'v.capacity'],
  [/^Between (\d+) and (\d+) days\.$/, 'v.between'],
  [/^Must be after the start\.$/, 'v.after'],
  [/^At most (\d+) hours long\.$/, 'v.hours'],
  [/^Pick a start time\.$/, 'v.pickStart'],
  [/^The start time has passed\.$/, 'v.startPassed'],
  [/^Within the next (\d+) days\.$/, 'v.within'],
  [/^Add the subject or topic\.$/, 'v.subject'],
  [/^Pick a valid time\.$/, 'v.pickTime'],
  [/^That time has passed\.$/, 'v.timePassed'],
  [/^Please leave out links, handles and phone numbers\.$/, 'v.noContacts'],
  [/^Posts that ask for fees, deposits, OTPs or chat-app contacts are not allowed\.$/, 'v.scam'],
  [/^Mentor offers are for students in year 3 or above\. You can ask for a mentor instead\.$/, 'v.mentor'],
];

export function validationText(message: string, lang: Lang): string {
  if (lang === 'en') return message;
  for (const [pattern, key] of PATTERNS) {
    const m = pattern.exec(message);
    if (m) return translate(lang, key).replace(/\{(\d)\}/g, (_, i: string) => m[Number(i) + 1] ?? '');
  }
  return message;
}
