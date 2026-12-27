export interface Note { id: string; subject: string; title: string; body: string; updated: number }
export function searchNotes(notes: Note[], q: string): Note[] {
  const n = q.trim().toLocaleLowerCase();
  return n ? notes.filter((x) => `${x.title}\n${x.body}`.toLocaleLowerCase().includes(n)) : notes;
}
export const notesText = (notes: Note[]): string =>
  [...new Set(notes.map((n) => n.subject))].sort().map((s) => `## ${s}\n\n${notes.filter((n) => n.subject === s).map((n) => `${n.title}\n${n.body}`).join('\n\n')}\n`).join('\n');
