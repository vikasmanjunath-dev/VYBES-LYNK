import { daysUntil } from './dates';
export const fine = (due: string, now: Date, rate: number): number => Math.max(0, -daysUntil(due, now)) * Math.max(0, rate);
