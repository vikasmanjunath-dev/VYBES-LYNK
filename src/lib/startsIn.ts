import { startsInText } from './events';
import type { Key } from './i18n';

/** The dashboard card's countdown wording, for event cards and pages: only for something starting within two days. */
export function startsIn(iso: string, t: (k: Key) => string, now = Date.now()): string | null {
  const ms = new Date(iso).getTime() - now;
  if (!(ms > 0) || ms > 48 * 3_600_000) return null;
  return startsInText(iso, 'upcoming', now, { live: t('soon.live'), now: t('soon.now'), min: t('soon.min'), h: t('soon.h'), hm: t('soon.hm') });
}
