import { dayName, fmtMin, fmtRange, freeWindows } from '../timetable';
import type { TimetableSlot } from '../types';
import type { Item } from './today';

export function freeText(slots: TimetableSlot[], head: string): string {
  const free = freeWindows(slots, []);
  const lines = [0, 1, 2, 3, 4, 5].flatMap((d) => { const xs = free.filter((w) => w.day === d); return xs.length ? [`${dayName(d)}: ${xs.map(fmtRange).join(', ')}`] : []; });
  return [head, ...lines].join('\n');
}
export const morningText = (items: Item[], head: string): string => [head, ...items.map((i) => `${i.at < 0 ? '-' : fmtMin(i.at)} ${i.label}${i.note ? ` (${i.note})` : ''}`)].join('\n');
