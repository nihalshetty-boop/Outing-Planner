import type { OutingStatus, OutingView } from '@shared/types';
import { prisma } from '../db';
import { HttpError } from '../errors';
import { computeLeader } from './consensus';

/** Loads an outing with everything the client needs, in one round trip. */
export async function loadOutingView(id: string): Promise<OutingView> {
  const outing = await prisma.outing.findUnique({
    where: { id },
    include: {
      slots: { orderBy: { startsAt: 'asc' } },
      venues: { orderBy: { createdAt: 'asc' } },
      participants: {
        orderBy: { createdAt: 'asc' },
        include: { availability: true, votes: true },
      },
    },
  });
  if (!outing) throw new HttpError(404, 'Outing not found');

  const participants = outing.participants.map((p) => ({
    name: p.name,
    slotIds: p.availability.map((a) => a.slotId),
    venueIds: p.votes.map((v) => v.venueId),
  }));

  return {
    id: outing.id,
    title: outing.title,
    description: outing.description,
    status: outing.status as OutingStatus,
    finalSlotId: outing.finalSlotId,
    finalVenueId: outing.finalVenueId,
    createdAt: outing.createdAt.toISOString(),
    slots: outing.slots.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
    })),
    venues: outing.venues.map(({ outingId: _o, createdAt: _c, ...v }) => v),
    participants,
    leader: computeLeader(outing.slots, outing.venues, participants),
  };
}
