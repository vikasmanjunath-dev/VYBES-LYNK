import { Fragment, type ReactNode } from 'react';
import { Highlight } from '../components/Highlight';

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

/** A sentence's punctuation is not part of the address; a closing bracket is only when the address opened it. */
function trimEnd(url: string): string {
  let u = url;
  for (;;) {
    const last = u.slice(-1);
    const open = last === ')' ? '(' : last === ']' ? '[' : null;
    if (/[.,;:!?।]/.test(last) || (open && u.split(open).length < u.split(last).length)) u = u.slice(0, -1);
    else return u;
  }
}

function safe(u: string): boolean {
  try { const p = new URL(u).protocol; return p === 'http:' || p === 'https:'; } catch { return false; }
}

/** The text split into plain pieces and http(s) addresses. */
export function splitLinks(text: string): { text: string; link: boolean }[] {
  const out: { text: string; link: boolean }[] = [];
  let at = 0;
  for (const match of text.matchAll(URL_RE)) {
    const url = trimEnd(match[0]);
    if (!safe(url)) continue;
    if (match.index > at) out.push({ text: text.slice(at, match.index), link: false });
    out.push({ text: url, link: true });
    at = match.index + url.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), link: false });
  return out;
}

export const hasLink = (text: string): boolean => splitLinks(text).some((p) => p.link);

/** User text with web addresses made tappable (new tab, full address visible) and searched words marked. */
export function Linkify({ text, query = null }: { text: string; query?: string | null }): ReactNode {
  return splitLinks(text).map((p, i) => p.link
    ? <a key={i} href={p.text} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2"><Highlight text={p.text} query={query} /></a>
    : <Fragment key={i}><Highlight text={p.text} query={query} /></Fragment>);
}
