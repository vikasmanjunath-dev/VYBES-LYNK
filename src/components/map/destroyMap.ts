import type L from 'leaflet';

/** `map.remove()` leaves Leaflet's zoom-animation timer running; when it fires it reads the removed map pane and throws. */
export function destroyMap(m: L.Map): void {
  (m as unknown as { _animatingZoom: boolean })._animatingZoom = false;   // the timer's own guard
  m.remove();
}
