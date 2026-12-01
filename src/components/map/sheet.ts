/** Bottom-sheet detents as fractions of the visible map height. */
export const DETENTS = [0.3, 0.6, 0.92] as const;
export type Detent = (typeof DETENTS)[number];
/** Dragged below this fraction the sheet closes. */
export const CLOSE_BELOW = 0.2;

/**
 * Where the sheet settles after a drag. `visible` is the fraction of the map the sheet covers at release,
 * `velocity` is the vertical release velocity in px/s (positive = moving down) and `height` the map height in px.
 * The release velocity is projected 0.2 s ahead so a flick goes to the next detent.
 */
export function snapDetent(visible: number, velocity: number, height: number): Detent | 'close' {
  const projected = visible - (velocity * 0.2) / Math.max(height, 1);
  if (projected < CLOSE_BELOW) return 'close';
  return DETENTS.reduce((best, d) => (Math.abs(d - projected) < Math.abs(best - projected) ? d : best), DETENTS[0] as Detent);
}
