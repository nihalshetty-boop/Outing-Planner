import type { ParticipantDTO, SlotLeader, VenueLeader } from '@shared/types';

interface SlotLike {
  id: string;
  startsAt: Date | string;
}

/**
 * The trip's most-available time option; ties go to the earliest slot.
 * Returns a null id when nobody has marked any time yet.
 */
export function computeSlotLeader(slots: SlotLike[], participants: ParticipantDTO[]): SlotLeader {
  const counts = countBy(participants.flatMap((p) => p.slotIds));
  const byTime = [...slots].sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
  const best = maxBy(byTime, (s) => counts.get(s.id) ?? 0);
  return { slotId: best?.item.id ?? null, slotCount: best?.score ?? 0 };
}

/**
 * One stop's most-upvoted venue; ties go to the venue suggested first (input order).
 * Participants' venue votes span every stop, but only this stop's venue ids can score,
 * so the full participant list can be passed without filtering.
 */
export function computeVenueLeader(venues: { id: string }[], participants: ParticipantDTO[]): VenueLeader {
  const counts = countBy(participants.flatMap((p) => p.venueIds));
  const best = maxBy(venues, (v) => counts.get(v.id) ?? 0);
  return { venueId: best?.item.id ?? null, venueCount: best?.score ?? 0 };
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
