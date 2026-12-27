export interface Piece { id: string; kind: 'cert' | 'project' | 'skill'; title: string; detail: string; url?: string; show: boolean }
export const summary = (items: Piece[]): string => items.filter((x) => x.show).map((x) => [x.title, x.detail, x.url].filter(Boolean).join(' - ')).join('\n');
