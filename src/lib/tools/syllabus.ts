export interface Module { id: string; name: string; done: boolean }
export interface Course { id: string; subject: string; modules: Module[] }
export const covered = (modules: { done: boolean }[]): number => (modules.length ? Math.round((modules.filter((m) => m.done).length * 100) / modules.length) : 0);
