import { Fragment, type ReactNode } from 'react';
import { matchRanges } from '../lib/chatSearch';

/** The text with the searched words marked. Plain text when nothing is being searched. */
export function Highlight({ text, query }: { text: string; query: string | null }) {
  const ranges = query ? matchRanges(text, query) : [];
  if (ranges.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(<Fragment key={at}>{text.slice(at, start)}</Fragment>);
    parts.push(<mark key={`m${start}`} className="rounded-sm bg-[#ffe58a] text-black">{text.slice(start, end)}</mark>);
    at = end;
  }
  parts.push(<Fragment key="end">{text.slice(at)}</Fragment>);
  return <>{parts}</>;
}
