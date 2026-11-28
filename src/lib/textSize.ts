/** Device-local text size. Every size in the app is in rem, so scaling the root size scales the whole interface. */
export type TextSize = 'default' | 'large' | 'xlarge';
export const TEXT_SIZES: { value: TextSize; label: string; percent: number }[] = [
  { value: 'default', label: 'Default', percent: 100 },
  { value: 'large', label: 'Large', percent: 112.5 },
  { value: 'xlarge', label: 'Largest', percent: 125 },
];
const KEY = 'vl-textsize';

export const isTextSize = (v: unknown): v is TextSize => TEXT_SIZES.some((s) => s.value === v);

export function loadTextSize(): TextSize {
  try { const v = localStorage.getItem(KEY); return isTextSize(v) ? v : 'default'; } catch { return 'default'; }
}

export function applyTextSize(size: TextSize): void {
  const pct = TEXT_SIZES.find((s) => s.value === size)?.percent ?? 100;
  document.documentElement.style.fontSize = pct === 100 ? '' : `${pct}%`;
}

export function saveTextSize(size: TextSize): void {
  try { if (size === 'default') localStorage.removeItem(KEY); else localStorage.setItem(KEY, size); } catch { /* not remembered */ }
  applyTextSize(size);
}
