import { daysUntil } from './dates';
import { loadTool } from './store';

export interface Due { id: string; title: string; kind: 'assignment' | 'lab' | 'record' | 'other'; date: string; done: boolean }
export const sortDues = <T extends { date: string; done: boolean }>(xs: T[]): T[] => [...xs].sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
/** Open work, fees and library books that are overdue, due today or tomorrow. */
export function dueNow(uid: string, now: Date = new Date()): { id: string; title: string; date: string; to: string }[] {
  const due = loadTool<Due[]>(uid, 'due', []).filter((x) => !x.done).map((x) => ({ ...x, to: '/tools/due' }));
  const fees = loadTool<Due[]>(uid, 'fees', []).filter((x) => !x.done).map((x) => ({ ...x, to: '/tools/fees' }));
  const books = loadTool<{ books: { id: string; title: string; due: string; returned: boolean }[] }>(uid, 'library', { books: [] }).books
    .filter((b) => !b.returned).map((b) => ({ id: b.id, title: b.title, date: b.due, to: '/tools/library' }));
  return [...due, ...fees, ...books].filter((x) => daysUntil(x.date, now) <= 1).sort((a, b) => a.date.localeCompare(b.date)).map(({ id, title, date, to }) => ({ id, title, date, to }));
}
