import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import type { CreateOutingResponse } from '@shared/types';
import { prisma } from '../db';
import { HttpError } from '../errors';
import { broadcastOuting } from '../realtime';
import { buildOutingIcs } from '../services/calendar';
import { loadOutingView } from '../services/outingView';
import {
  createOutingInput,
  finalizeInput,
  participantName,
  reorderInput,
  responseInput,
  slotInput,
  stopInput,
  venueInput,
} from '../validation';

export const outingsRouter = Router();

/** The client sends its socket id so it can be excluded from the broadcast it caused. */
const socketIdOf = (req: Request) => req.header('x-socket-id') || undefined;

function tokensMatch(given: string | null | undefined, expected: string) {
  const g = Buffer.from(given ?? '');
  const e = Buffer.from(expected);
  return g.length === e.length && timingSafeEqual(g, e);
}

/**
 * Finds or creates the participant row for `name`, enforcing the per-name claim:
 * the first save for a name issues a random secret, and every later save for that
 * name must present it. Rows with no secret yet (never saved, or seeded before this
 * existed) are claimed by whoever saves next, matching the pre-existing "type your
 * name again to resume" flow for the legitimate case.
 */
async function claimParticipant(outingId: string, name: string, providedSecret: string | null) {
  const existing = await prisma.participant.findUnique({ where: { outingId_name: { outingId, name } } });
  if (existing) {
    if (!existing.secret) {
      const secret = providedSecret || randomBytes(16).toString('hex');
      await prisma.participant.update({ where: { id: existing.id }, data: { secret } });
      return { id: existing.id, issuedSecret: secret };
    }
    if (!tokensMatch(providedSecret, existing.secret)) {
      throw new HttpError(403, 'That name is already in use for this outing. Pick another name, or reopen it from the browser you used to vote.');
    }
    return { id: existing.id, issuedSecret: null };
  }
  const secret = providedSecret || randomBytes(16).toString('hex');
  try {
    const created = await prisma.participant.create({ data: { outingId, name, secret } });
    return { id: created.id, issuedSecret: secret };
  } catch {
    // Lost a create race to a concurrent first save for the same name; retry as an update.
    return claimParticipant(outingId, name, providedSecret);
  }
}

async function getOpenOuting(id: string) {
  const outing = await prisma.outing.findUnique({
    where: { id },
    include: {
      slots: { select: { id: true } },
      stops: { include: { venues: { select: { id: true } } } },
    },
  });
  if (!outing) throw new HttpError(404, 'Outing not found');
  if (outing.status === 'FINALIZED') throw new HttpError(409, 'This outing is already locked in');
  return outing;
}

function assertSubset(ids: string[], allowed: { id: string }[], label: string) {
  const valid = new Set(allowed.map((a) => a.id));
  const unknown = ids.filter((id) => !valid.has(id));
  if (unknown.length) throw new HttpError(400, `Unknown ${label} for this outing: ${unknown.join(', ')}`);
}

type OpenOuting = Awaited<ReturnType<typeof getOpenOuting>>;

const allVenues = (outing: OpenOuting) => outing.stops.flatMap((s) => s.venues);

function findStop(outing: OpenOuting, stopId: string) {
  const stop = outing.stops.find((s) => s.id === stopId);
  if (!stop) throw new HttpError(404, 'Unknown stop for this outing');
  return stop;
}

outingsRouter.post('/', async (req, res) => {
  const input = createOutingInput.parse(req.body);
  const hostToken = randomBytes(16).toString('hex');

  const outing = await prisma.outing.create({
    data: {
      title: input.title,
      description: input.description,
      hostToken,
      slots: { create: input.slots },
      stops: {
        create: input.stops.map((s, order) => ({ name: s.name, order, venues: { create: s.venues } })),
      },
    },
  });

  const body: CreateOutingResponse = { outing: await loadOutingView(outing.id), hostToken };
  res.status(201).json(body);
});

/** Anyone with the link can add a new leg of the trip, same openness as suggesting a venue. */
outingsRouter.post('/:id/stops', async (req, res) => {
  const input = stopInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);

  const { _max } = await prisma.stop.aggregate({ where: { outingId: outing.id }, _max: { order: true } });
  await prisma.stop.create({
    data: {
      outingId: outing.id,
      name: input.name,
      order: (_max.order ?? -1) + 1,
      venues: { create: input.venues },
    },
  });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.status(201).json(view);
});

/** Swaps this stop's `order` with its neighbor; a no-op at either end of the list. */
outingsRouter.post('/:id/stops/:stopId/reorder', async (req, res) => {
  const { direction } = reorderInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);
  const stop = findStop(outing, req.params.stopId);

  const ordered = [...outing.stops].sort((a, b) => a.order - b.order);
  const index = ordered.findIndex((s) => s.id === stop.id);
  const neighborIndex = direction === 'up' ? index - 1 : index + 1;
  const neighbor = ordered[neighborIndex];

  if (neighbor) {
    await prisma.$transaction([
      prisma.stop.update({ where: { id: stop.id }, data: { order: neighbor.order } }),
      prisma.stop.update({ where: { id: neighbor.id }, data: { order: stop.order } }),
    ]);
  }

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.json(view);
});

outingsRouter.get('/:id', async (req, res) => {
  res.json(await loadOutingView(req.params.id));
});

/** A calendar event for the locked-in plan, served as a real file so phones offer "Add to Calendar". */
outingsRouter.get('/:id/calendar.ics', async (req, res) => {
  const outing = await loadOutingView(req.params.id);
  // From config, not request headers: the dev proxy rewrites Host, and a header-derived origin
  // would let a crafted link put someone else's URL into the calendar file.
  const appUrl = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  const ics = buildOutingIcs(outing, `${appUrl}/o/${outing.id}`);
  if (!ics) throw new HttpError(409, 'This outing is not locked in yet');

  const filename = outing.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'outing';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.ics"`);
  res.send(ics);
});

/**
 * Replaces one participant's full selection (availability + venue votes).
 * Idempotent: sending the same body twice gives the same result, so retries and
 * out-of-order tabs can't double-count. Delete + insert runs in one transaction.
 */
outingsRouter.put('/:id/participants/:name/response', async (req, res) => {
  const name = participantName.parse(req.params.name);
  const { slotIds, venueIds } = responseInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);
  // A single save can touch ids from several stops at once, so validate against the union.
  assertSubset(slotIds, outing.slots, 'slot ids');
  assertSubset(venueIds, allVenues(outing), 'venue ids');

  const { id: participantId, issuedSecret } = await claimParticipant(outing.id, name, req.header('x-participant-secret') ?? null);

  await prisma.$transaction(async (tx) => {
    await tx.availability.deleteMany({ where: { participantId } });
    await tx.venueVote.deleteMany({ where: { participantId } });
    await tx.availability.createMany({
      data: [...new Set(slotIds)].map((slotId) => ({ participantId, slotId })),
    });
    await tx.venueVote.createMany({
      data: [...new Set(venueIds)].map((venueId) => ({ participantId, venueId })),
    });
  });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  // The caller must echo this back on every later save for this name; it proves the claim.
  if (issuedSecret) res.setHeader('X-Participant-Secret', issuedSecret);
  res.json(view);
});

/** Anyone with the link can add a time option for the whole trip while voting is open. */
outingsRouter.post('/:id/slots', async (req, res) => {
  const input = slotInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);
  await prisma.timeSlot.create({ data: { ...input, outingId: outing.id } });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.status(201).json(view);
});

/** Anyone with the link can suggest a venue for an existing stop while voting is open. */
outingsRouter.post('/:id/stops/:stopId/venues', async (req, res) => {
  const input = venueInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);
  const stop = findStop(outing, req.params.stopId);
  await prisma.venue.create({ data: { ...input, stopId: stop.id } });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.status(201).json(view);
});

/**
 * Locks in the whole trip at once: one time option for the trip, plus one venue per stop.
 * Every stop must be covered. A stop with venues needs one of its own; a stop with none is
 * locked in with a null venue ("place not decided"). All of this is checked before writing.
 */
outingsRouter.post('/:id/finalize', async (req, res) => {
  const { slotId, choices } = finalizeInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);

  if (!tokensMatch(req.header('x-host-token'), outing.hostToken)) {
    throw new HttpError(403, 'Only the host can lock in this outing');
  }
  assertSubset([slotId], outing.slots, 'slot id');

  const choiceByStop = new Map(choices.map((c) => [c.stopId, c]));
  for (const c of choices) findStop(outing, c.stopId);
  const missing = outing.stops.filter((s) => !choiceByStop.has(s.id));
  if (missing.length) {
    throw new HttpError(400, `Missing a final pick for: ${missing.map((s) => s.name).join(', ')}`);
  }

  for (const stop of outing.stops) {
    const { venueId } = choiceByStop.get(stop.id)!;
    if (venueId) {
      assertSubset([venueId], stop.venues, `venue id for stop "${stop.name}"`);
    } else if (stop.venues.length > 0) {
      throw new HttpError(400, `Pick a venue for "${stop.name}"`);
    }
  }

  await prisma.$transaction([
    prisma.outing.update({ where: { id: outing.id }, data: { status: 'FINALIZED', finalSlotId: slotId } }),
    ...choices.map((c) => prisma.stop.update({ where: { id: c.stopId }, data: { finalVenueId: c.venueId } })),
  ]);

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.json(view);
});
