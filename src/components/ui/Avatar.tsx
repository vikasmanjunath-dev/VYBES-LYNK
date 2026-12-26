import clsx from 'clsx';
import { m } from '../../lib/motion';
import { useT } from '../../hooks/useT';

const PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['#0a6ae0', '#0a4fb3'], ['#1f8f45', '#146b31'], ['#cf3a00', '#a32a00'], ['#c4223f', '#9c1a31'],
  ['#7a3fd1', '#5b2aa8'], ['#0f7a8c', '#0b5e6d'], ['#a14f00', '#7e3d00'], ['#5d5bd0', '#4442a8'],
];
function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}
/** The first character as a reader sees it: a whole emoji, or a letter with its vowel sign. */
const first = (word: string): string => (typeof Intl.Segmenter === 'function'
  ? [...new Intl.Segmenter().segment(word)][0]?.segment
  : Array.from(word)[0]) ?? '';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts.length ? first(parts[0]!) : '?') + (parts.length > 1 ? first(parts[parts.length - 1]!) : '')).toUpperCase();
}
/** Curated, AA-contrast iOS-style system-colour gradients (white initials on top), picked deterministically from the id. */
export function avatarGradient(seed: string): string {
  const [a, b] = PALETTE[hash(seed) % PALETTE.length]!;
  return `linear-gradient(180deg, ${a}, ${b})`;
}
const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim().replace(/\/+$/, '');
/** The only remote place a profile photo may live: our own public avatars bucket (mirrors the server's avatar_url_prefix). */
export const AVATAR_PREFIX = SUPABASE_URL ? `${SUPABASE_URL}/storage/v1/object/public/avatars/` : '';

/**
 * Allow-list for <img src>. Real mode: only `<AVATAR_PREFIX><uid>/<file>`. Demo mode (no Supabase URL): local blob:/data:image previews only.
 * Never any other host, scheme or javascript: URL, so a profile cannot make other people's browsers call a third-party server.
 */
export function safeImageUrl(url: string | null | undefined, prefix: string = AVATAR_PREFIX): string | null {
  if (!url) return null;
  if (/^blob:/i.test(url)) return url;
  if (!prefix) return /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(url) ? url : null;
  if (!url.startsWith(prefix)) return null;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,100}$/i.test(url.slice(prefix.length)) ? url : null;
}

const sizes = { xs: 'h-7 w-7 text-[0.625rem]', sm: 'h-10 w-10 text-xs', md: 'h-12 w-12 text-sm', lg: 'h-16 w-16 text-lg', xl: 'h-24 w-24 text-2xl' };

export function Avatar({ name, id, url, size = 'md', className, pulse }: { name: string; id: string; url?: string | null; size?: keyof typeof sizes; className?: string; pulse?: boolean }) {
  const src = safeImageUrl(url);
  const { t } = useT();
  return (
    <m.span
      initial={false}
      animate={pulse ? { scale: [1, 1.08, 1] } : undefined}
      transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
      className={clsx('inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-white', sizes[size], className)}
      style={src ? undefined : { background: avatarGradient(id) }}
      role="img"
      aria-label={t('av.photo').replace('{name}', () => name)}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" /> : initials(name)}
    </m.span>
  );
}
