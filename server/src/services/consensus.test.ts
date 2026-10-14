import { describe, expect, it } from 'vitest';
import { computeSlotLeader, computeVenueLeader } from './consensus';

const slots = [
  { id: 'sat', startsAt: '2026-10-17T18:00:00Z' },
  { id: 'fri', startsAt: '2026-10-16T19:00:00Z' },
  { id: 'sun', startsAt: '2026-10-18T13:00:00Z' },
];
const venues = [{ id: 'ramen' }, { id: 'tacos' }, { id: 'games' }];

describe('computeSlotLeader', () => {
  it('returns no leader when nobody has voted', () => {
    expect(computeSlotLeader(slots, [])).toEqual({ slotId: null, slotCount: 0 });
  });

  it('returns no leader when participants selected nothing', () => {
    expect(computeSlotLeader(slots, [{ name: 'A', slotIds: [], venueIds: [] }]).slotId).toBeNull();
  });

  it('picks the slot with the most availability', () => {
    const leader = computeSlotLeader(slots, [
      { name: 'A', slotIds: ['sat', 'sun'], venueIds: [] },
      { name: 'B', slotIds: ['sun'], venueIds: [] },
      { name: 'C', slotIds: ['fri', 'sun'], venueIds: [] },
    ]);
    expect(leader).toEqual({ slotId: 'sun', slotCount: 3 });
  });

  it('breaks slot ties by earliest start time, regardless of input order', () => {
    const leader = computeSlotLeader(slots, [
      { name: 'A', slotIds: ['sat'], venueIds: [] },
      { name: 'B', slotIds: ['fri'], venueIds: [] },
    ]);
    expect(leader.slotId).toBe('fri');
  });
});

describe('computeVenueLeader', () => {
  it('returns no leader when nobody has voted', () => {
    expect(computeVenueLeader(venues, [])).toEqual({ venueId: null, venueCount: 0 });
  });

  it('picks the most-upvoted venue', () => {
    const leader = computeVenueLeader(venues, [
      { name: 'A', slotIds: [], venueIds: ['games'] },
      { name: 'B', slotIds: [], venueIds: ['games', 'ramen'] },
    ]);
    expect(leader).toEqual({ venueId: 'games', venueCount: 2 });
  });

  it('breaks venue ties by suggestion order', () => {
    const leader = computeVenueLeader(venues, [
      { name: 'A', slotIds: [], venueIds: ['games'] },
      { name: 'B', slotIds: [], venueIds: ['tacos'] },
    ]);
    expect(leader.venueId).toBe('tacos');
  });

  it('ignores votes for venues that belong to other stops', () => {
    const leader = computeVenueLeader([{ id: 'ramen' }], [{ name: 'A', slotIds: [], venueIds: ['park', 'park2'] }]);
    expect(leader.venueId).toBeNull();
  });
});
