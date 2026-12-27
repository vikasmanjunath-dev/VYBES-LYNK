import { addDays } from './dates';
export const pruneMood = (m: Record<string, number>, today: string): Record<string, number> => Object.fromEntries(Object.entries(m).filter(([d]) => d > addDays(today, -90)));
