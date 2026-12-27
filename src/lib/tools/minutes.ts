export interface Meeting { id: string; title: string; date: string; notes: string; actions: { id: string; what: string; who: string; due: string; done: boolean }[] }
export const minutesText = (m: Meeting): string => [`${m.title} (${m.date})`, m.notes, ...m.actions.map((a) => `- ${a.what}${a.who || a.due ? ` (${[a.who, a.due].filter(Boolean).join(', ')})` : ''}`)].filter(Boolean).join('\n');
