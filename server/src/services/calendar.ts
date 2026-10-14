import type { OutingView } from '@shared/types';

/** RFC 5545 TEXT escaping: backslash, semicolon, comma and newlines. */
function escapeText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** RFC 5545 asks for lines of at most 75 octets; longer ones continue on a line starting with a space. */
function fold(line: string) {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    // Continuation lines spend one octet on the leading space.
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

const utcStamp = (iso: string | Date) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * One calendar event for a locked-in outing: the trip's time, the first decided place as the
 * location, and the stops in order in the description. Returns null if the outing isn't locked in.
 */
export function buildOutingIcs(outing: OutingView, outingUrl: string, now = new Date()): string | null {
  const slot = outing.slots.find((s) => s.id === outing.finalSlotId);
  if (outing.status !== 'FINALIZED' || !slot) return null;

  const stops = outing.stops.map((stop) => ({
    name: stop.name,
    venue: stop.venues.find((v) => v.id === stop.finalVenueId) ?? null,
  }));
  const place = (v: { name: string; address: string | null }) => [v.name, v.address].filter(Boolean).join(', ');
  const firstPlace = stops.find((s) => s.venue)?.venue;

  const description = [
    ...(outing.description ? [outing.description, ''] : []),
    ...stops.map((s, i) => {
      const line = `${i + 1}. ${s.name}: ${s.venue ? place(s.venue) : 'Place not decided'}`;
      return s.venue?.url ? `${line}\n   ${s.venue.url}` : line;
    }),
    '',
    `Plan: ${outingUrl}`,
  ].join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Outing Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${outing.id}@outing-planner`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(slot.startsAt)}`,
    `DTEND:${utcStamp(slot.endsAt)}`,
    `SUMMARY:${escapeText(outing.title)}`,
    ...(firstPlace ? [`LOCATION:${escapeText(place(firstPlace))}`] : []),
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${outingUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}
