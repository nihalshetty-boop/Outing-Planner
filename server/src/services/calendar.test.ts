import { describe, expect, it } from 'vitest';
import type { OutingView, VenueDTO } from '@shared/types';
import { buildOutingIcs } from './calendar';

const venue = (id: string, name: string, address: string | null, url: string | null = null): VenueDTO => ({
  id,
  name,
  address,
  url,
  placeId: null,
  photoUrl: null,
  rating: null,
  priceLevel: null,
});

const leader = { venueId: null, venueCount: 0 };

const outing: OutingView = {
  id: 'trip1',
  title: 'Books, park; ramen',
  description: null,
  status: 'FINALIZED',
  createdAt: '2026-10-01T00:00:00Z',
  slots: [{ id: 's1', startsAt: '2026-10-17T21:00:00.000Z', endsAt: '2026-10-18T02:00:00.000Z' }],
  finalSlotId: 's1',
  slotLeader: { slotId: 's1', slotCount: 3 },
  stops: [
    {
      id: 'a',
      name: 'Bookstore',
      order: 0,
      venues: [venue('v1', 'BookShop West Portal', '80 W Portal Ave, San Francisco', 'https://maps.google.com/?cid=1')],
      finalVenueId: 'v1',
      leader,
    },
    { id: 'b', name: 'Dessert', order: 1, venues: [], finalVenueId: null, leader },
  ],
  participants: [],
  participantCount: 3,
};

const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const field = (ics: string, name: string) => unfold(ics).split('\r\n').find((l) => l.startsWith(`${name}:`));

describe('buildOutingIcs', () => {
  it('returns null until the outing is locked in', () => {
    expect(buildOutingIcs({ ...outing, status: 'OPEN' }, 'http://x/o/trip1')).toBeNull();
  });

  it('uses the locked time in UTC and the first decided place as the location', () => {
    const ics = buildOutingIcs(outing, 'http://x/o/trip1', new Date('2026-10-14T12:00:00Z'))!;
    expect(field(ics, 'DTSTART')).toBe('DTSTART:20261017T210000Z');
    expect(field(ics, 'DTEND')).toBe('DTEND:20261018T020000Z');
    expect(field(ics, 'DTSTAMP')).toBe('DTSTAMP:20261014T120000Z');
    expect(field(ics, 'LOCATION')).toBe('LOCATION:BookShop West Portal\\, 80 W Portal Ave\\, San Francisco');
    expect(field(ics, 'UID')).toBe('UID:trip1@outing-planner');
  });

  it('escapes text and lists every stop in order, including undecided ones', () => {
    const ics = buildOutingIcs(outing, 'http://x/o/trip1')!;
    expect(field(ics, 'SUMMARY')).toBe('SUMMARY:Books\\, park\\; ramen');
    const description = field(ics, 'DESCRIPTION')!;
    expect(description).toContain('1. Bookstore: BookShop West Portal\\, 80 W Portal Ave\\, San Francisco');
    expect(description).toContain('2. Dessert: Place not decided');
    expect(description).toContain('Plan: http://x/o/trip1');
  });

  it('uses CRLF and folds long lines to 75 octets', () => {
    const ics = buildOutingIcs(outing, 'http://x/o/trip1')!;
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '').includes('\n')).toBe(false);
    for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
});
