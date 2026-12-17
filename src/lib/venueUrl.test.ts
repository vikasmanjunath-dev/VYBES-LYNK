import { describe, expect, it } from 'vitest';
import { venueMapUrl } from './venueUrl';

describe('venueMapUrl', () => {
  it('encodes venue plus campus', () => expect(venueMapUrl('Block A & B')).toBe('https://www.google.com/maps/search/?api=1&query=Block%20A%20%26%20B%20DSATM%20Bengaluru'));
  it('is null for blank', () => expect(venueMapUrl('  ')).toBeNull());
  it('is null for online and link venues', () => { for (const v of ['Online', 'https://meet.example/x', 'Google Meet', 'Zoom call']) expect(venueMapUrl(v)).toBeNull(); });
  it('keeps a hall whose name merely contains such a word', () => expect(venueMapUrl('Seminar hall (zoom room)')).not.toBeNull());
});
