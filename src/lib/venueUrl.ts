/** Maps search link for a venue, biased to the campus so "Seminar Hall" finds the right one. */
export function venueMapUrl(venue: string, campus = 'DSATM Bengaluru'): string | null {
  const v = venue.trim();
  if (!v || /^(https?:|www\.|online\b|virtual\b|google meet\b|zoom\b|teams\b)/i.test(v)) return null;   // nothing to show on a map
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v} ${campus}`)}`;
}
