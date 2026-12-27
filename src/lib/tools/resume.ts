export interface Entry { title: string; detail: string; year?: string }
export interface Resume { headline: string; email: string; phone: string; links: string[]; edu: Entry[]; projects: Entry[]; skills: string }
export const EMPTY_RESUME: Resume = { headline: '', email: '', phone: '', links: [], edu: [], projects: [], skills: '' };
export function toText(r: Resume, name: string, head: { edu: string; projects: string; skills: string; links: string }): string {
  const section = (title: string, lines: string[]) => (lines.length ? ['', title.toUpperCase(), ...lines] : []);
  const entry = (e: Entry) => [e.title, e.detail, e.year].filter(Boolean).join(' - ');
  return [name, r.headline, r.email, r.phone].filter(Boolean)
    .concat(section(head.edu, r.edu.map(entry)), section(head.projects, r.projects.map(entry)), section(head.skills, r.skills.trim() ? [r.skills.trim()] : []), section(head.links, r.links)).join('\n');
}
