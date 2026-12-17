/** KR2.4: a circle of five. How many more connections reach it, or null once there (or before the first one, when the empty state already guides). */
export const CIRCLE_GOAL = 5;
export function connectionsLeft(count: number): number | null {
  return Number.isInteger(count) && count >= 1 && count < CIRCLE_GOAL ? CIRCLE_GOAL - count : null;
}
