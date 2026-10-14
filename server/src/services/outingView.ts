import type { OutingStatus, OutingView, StopDTO } from '@shared/types';
import { prisma } from '../db';
import { HttpError } from '../errors';
import { computeSlotLeader, computeVenueLeader } from './consensus';

/** Loads an outing with everything the client needs, in one round trip. */
export async function loadOutingView(id: string): Promise<OutingView> {
  const outing = await prisma.outing.findUnique({
    where: { id },
    include: {
      slots: { orderBy: { startsAt: 'asc' } },
      stops: {
        orderBy: { order: 'asc' },
        include: { venues: { orderBy: { createdAt: 'asc' } } },
      },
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

  const stops: StopDTO[] = outing.stops.map((stop) => ({
    id: stop.id,
    name: stop.name,
    order: stop.order,
    venues: stop.venues.map(({ stopId: _s, createdAt: _c, ...v }) => v),
    finalVenueId: stop.finalVenueId,
    leader: computeVenueLeader(stop.venues, participants),
  }));

  return {
    id: outing.id,
    title: outing.title,
    description: outing.description,
    status: outing.status as OutingStatus,
    createdAt: outing.createdAt.toISOString(),
    slots: outing.slots.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
    })),
    finalSlotId: outing.finalSlotId,
    slotLeader: computeSlotLeader(outing.slots, participants),
    stops,
    participants,
    participantCount: participants.length,
  };
}
