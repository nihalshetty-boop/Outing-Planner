import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export const venueInput = z.object({
  name: z.string().trim().min(1).max(120),
  address: optionalText(300),
  placeId: optionalText(300),
  photoUrl: z.string().url().nullish().transform((v) => v ?? null),
  rating: z.number().min(0).max(5).nullish().transform((v) => v ?? null),
  priceLevel: z.number().int().min(0).max(4).nullish().transform((v) => v ?? null),
  url: z.string().url().nullish().or(z.literal('')).transform((v) => v || null),
});

export const slotInput = z
  .object({ startsAt: z.coerce.date(), endsAt: z.coerce.date() })
  .refine((s) => s.endsAt > s.startsAt, { message: 'endsAt must be after startsAt' });

const stopName = z.string().trim().min(1).max(80);

/** A stop as part of outing creation: needs at least one time option up front. */
export const stopInput = z.object({
  name: stopName,
  slots: z.array(slotInput).min(1, 'Add at least one time slot').max(50),
  venues: z.array(venueInput).max(30),
});

/** A stop added later to an open outing: can start bare and be filled in via "add venue". */
export const addStopInput = z.object({
  name: stopName,
  slots: z.array(slotInput).max(50).default([]),
  venues: z.array(venueInput).max(30).default([]),
});

export const createOutingInput = z.object({
  title: z.string().trim().min(1).max(100),
  description: optionalText(500),
  stops: z.array(stopInput).min(1, 'Add at least one stop').max(20),
});

export const participantName = z.string().trim().min(1, 'Name is required').max(40);

export const responseInput = z.object({
  slotIds: z.array(z.string()).max(100),
  venueIds: z.array(z.string()).max(100),
});

export const finalizeInput = z.object({
  choices: z
    .array(
      z.object({
        stopId: z.string(),
        slotId: z.string(),
        venueId: z.string().nullable(),
      }),
    )
    .min(1),
});

export const reorderInput = z.object({
  direction: z.enum(['up', 'down']),
});
