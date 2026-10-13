import { describe, expect, it } from 'vitest';
import { computeLeader } from './consensus';

const slots = [
  { id: 'sat', startsAt: '2026-10-17T18:00:00Z' },
  { id: 'fri', startsAt: '2026-10-16T19:00:00Z' },
  { id: 'sun', startsAt: '2026-10-18T13:00:00Z' },
];
const venues = [{ id: 'ramen' }, { id: 'tacos' }, { id: 'games' }];

describe('computeLeader', () => {
  it('returns no leader when nobody has voted', () => {
    expect(computeLeader(slots, venues, [])).toEqual({
      participantCount: 0,
      slotId: null,
      slotCount: 0,
      venueId: null,
      venueCount: 0,
    });
  });

  it('returns no leader when participants selected nothing', () => {
    const leader = computeLeader(slots, venues, [{ name: 'A', slotIds: [], venueIds: [] }]);
    expect(leader.participantCount).toBe(1);
    expect(leader.slotId).toBeNull();
    expect(leader.venueId).toBeNull();
  });

  it('handles a single participant', () => {
    const leader = computeLeader(slots, venues, [{ name: 'A', slotIds: ['sun'], venueIds: ['tacos'] }]);
    expect(leader).toMatchObject({ slotId: 'sun', slotCount: 1, venueId: 'tacos', venueCount: 1 });
  });

  it('picks the slot with the most availability', () => {
    const leader = computeLeader(slots, venues, [
      { name: 'A', slotIds: ['sat', 'sun'], venueIds: ['games'] },
      { name: 'B', slotIds: ['sun'], venueIds: ['games', 'ramen'] },
      { name: 'C', slotIds: ['fri', 'sun'], venueIds: ['ramen'] },
    ]);
    expect(leader).toMatchObject({ participantCount: 3, slotId: 'sun', slotCount: 3 });
  });

  it('breaks slot ties by earliest start time, regardless of input order', () => {
    const leader = computeLeader(slots, venues, [
      { name: 'A', slotIds: ['sat'], venueIds: [] },
      { name: 'B', slotIds: ['fri'], venueIds: [] },
    ]);
    expect(leader.slotId).toBe('fri');
  });

  it('breaks venue ties by suggestion order', () => {
    const leader = computeLeader(slots, venues, [
      { name: 'A', slotIds: [], venueIds: ['games'] },
      { name: 'B', slotIds: [], venueIds: ['tacos'] },
    ]);
    expect(leader.venueId).toBe('tacos');
  });
});
