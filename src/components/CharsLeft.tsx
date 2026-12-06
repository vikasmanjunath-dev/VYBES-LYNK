/** Shown only in the last 100 characters of a limit, so the box stays clean the rest of the time. */
export function CharsLeft({ length, max }: { length: number; max: number }) {
  const left = max - length;
  if (left > 100) return null;
  return <p role="status" data-testid="chars-left" className={`px-4 py-1 text-right text-[0.75rem] font-semibold ${left === 0 ? 'text-danger' : 'text-muted'}`}>{left} / {max}</p>;
}
