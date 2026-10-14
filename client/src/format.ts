import type { SlotDTO } from '@shared/types';

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
export const formatTimeRange = (s: SlotDTO) =>
  `${timeFmt.format(new Date(s.startsAt))} – ${timeFmt.format(new Date(s.endsAt))}`;
export const formatSlot = (s: SlotDTO) => `${formatDay(s.startsAt)}, ${formatTimeRange(s)}`;

export const formatPrice = (level: number | null) => (level === null ? null : level === 0 ? 'Free' : '$'.repeat(level));

type Place = { name: string; address: string | null; placeId: string | null; url: string | null };

const placeQuery = (venue: Place) => [venue.name, venue.address].filter(Boolean).join(', ');

/** The venue's own link (its Google Maps page, for Places venues), else a Maps search for it. */
export const mapsUrl = (venue: Place) =>
  venue.url ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery(venue))}`;

/**
 * Google Maps directions through the places in order: first is the origin, last the destination,
 * the rest waypoints. Place ids pin the exact venue when known; the text query is still required.
 * With one place, Maps routes there from the viewer's location.
 */
export function routeUrl(venues: Place[]) {
  const params = new URLSearchParams({ api: '1' });
  const destination = venues[venues.length - 1];
  const origin = venues.length > 1 ? venues[0] : null;
  const waypoints = venues.slice(1, -1);

  if (origin) {
    params.set('origin', placeQuery(origin));
    if (origin.placeId) params.set('origin_place_id', origin.placeId);
  }
  params.set('destination', placeQuery(destination));
  if (destination.placeId) params.set('destination_place_id', destination.placeId);
  if (waypoints.length) {
    params.set('waypoints', waypoints.map(placeQuery).join('|'));
    // Ids must line up one-to-one with the waypoints, so only send them if every waypoint has one.
    if (waypoints.every((w) => w.placeId)) params.set('waypoint_place_ids', waypoints.map((w) => w.placeId).join('|'));
  }
  return `https://www.google.com/maps/dir/?${params}`;
}
