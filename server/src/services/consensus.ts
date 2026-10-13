import type { Leader, ParticipantDTO } from '@shared/types';

interface SlotLike {
  id: string;
  startsAt: Date | string;
}

/**
 * Picks the current front-runners.
 * Slot: most participants available; ties go to the earliest slot.
 * Venue: most upvotes; ties go to the venue suggested first (input order).
 * Returns null ids when nobody has voted for anything yet.
 */
export function computeLeader(
  slots: SlotLike[],
  venues: { id: string }[],
  participants: ParticipantDTO[],
): Leader {
  const slotCounts = countBy(participants.flatMap((p) => p.slotIds));
  const venueCounts = countBy(participants.flatMap((p) => p.venueIds));

  const byTime = [...slots].sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
  const bestSlot = maxBy(byTime, (s) => slotCounts.get(s.id) ?? 0);
  const bestVenue = maxBy(venues, (v) => venueCounts.get(v.id) ?? 0);

  return {
    participantCount: participants.length,
    slotId: bestSlot?.item.id ?? null,
    slotCount: bestSlot?.score ?? 0,
    venueId: bestVenue?.item.id ?? null,
    venueCount: bestVenue?.score ?? 0,
  };
}

function countBy(ids: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

/** First item with the highest strictly-positive score (stable, so input order breaks ties). */
function maxBy<T>(items: T[], score: (item: T) => number): { item: T; score: number } | null {
  let best: { item: T; score: number } | null = null;
  for (const item of items) {
    const s = score(item);
    if (s > 0 && (!best || s > best.score)) best = { item, score: s };
  }
  return best;
}
