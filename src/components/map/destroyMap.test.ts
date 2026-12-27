import L from 'leaflet';
import { describe, expect, it } from 'vitest';
import { destroyMap } from './destroyMap';

describe('leaving the map while it is zooming', () => {
  it('the zoom timer that fires afterwards does nothing', () => {
    const el = document.body.appendChild(document.createElement('div'));
    const m = L.map(el, { center: [12.9, 77.5], zoom: 17 });
    const inner = m as unknown as { _animatingZoom: boolean; _animateToCenter: L.LatLng; _animateToZoom: number; _onZoomTransitionEnd(): void };
    inner._animatingZoom = true; inner._animateToCenter = L.latLng(12.9, 77.5); inner._animateToZoom = 18;
    destroyMap(m);
    expect(() => inner._onZoomTransitionEnd()).not.toThrow();
  });
});
