import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import type { CreateOutingResponse } from '@shared/types';
import { prisma } from '../db';
import { HttpError } from '../errors';
import { broadcastOuting } from '../realtime';
import { loadOutingView } from '../services/outingView';
import { createOutingInput, finalizeInput, participantName, responseInput, venueInput } from '../validation';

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
    include: { slots: { select: { id: true } }, venues: { select: { id: true } } },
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

outingsRouter.post('/', async (req, res) => {
  const input = createOutingInput.parse(req.body);
  const hostToken = randomBytes(16).toString('hex');

  const outing = await prisma.outing.create({
    data: {
      title: input.title,
      description: input.description,
      hostToken,
      slots: { create: input.slots },
      venues: { create: input.venues },
    },
  });

  const body: CreateOutingResponse = { outing: await loadOutingView(outing.id), hostToken };
  res.status(201).json(body);
});

outingsRouter.get('/:id', async (req, res) => {
  res.json(await loadOutingView(req.params.id));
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
  assertSubset(slotIds, outing.slots, 'slot ids');
  assertSubset(venueIds, outing.venues, 'venue ids');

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

outingsRouter.post('/:id/venues', async (req, res) => {
  const input = venueInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);
  await prisma.venue.create({ data: { ...input, outingId: outing.id } });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.status(201).json(view);
});

outingsRouter.post('/:id/finalize', async (req, res) => {
  const { slotId, venueId } = finalizeInput.parse(req.body);
  const outing = await getOpenOuting(req.params.id);

  if (!tokensMatch(req.header('x-host-token'), outing.hostToken)) {
    throw new HttpError(403, 'Only the host can lock in this outing');
  }
  assertSubset([slotId], outing.slots, 'slot id');
  if (venueId) assertSubset([venueId], outing.venues, 'venue id');

  await prisma.outing.update({
    where: { id: outing.id },
    data: { status: 'FINALIZED', finalSlotId: slotId, finalVenueId: venueId },
  });

  const view = await loadOutingView(outing.id);
  broadcastOuting(view, socketIdOf(req));
  res.json(view);
});
