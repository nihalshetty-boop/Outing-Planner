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

/** A stop only holds venue options; it can start empty and be filled in via "add venue". */
export const stopInput = z.object({
  name: stopName,
  venues: z.array(venueInput).max(30).default([]),
});

export const createOutingInput = z.object({
  title: z.string().trim().min(1).max(100),
  description: optionalText(500),
  slots: z.array(slotInput).min(1, 'Add at least one time slot').max(50),
  stops: z.array(stopInput).min(1, 'Add at least one stop').max(20),
});

export const participantName = z.string().trim().min(1, 'Name is required').max(40);

export const responseInput = z.object({
  slotIds: z.array(z.string()).max(100),
  venueIds: z.array(z.string()).max(100),
});

export const finalizeInput = z.object({
  slotId: z.string(),
  choices: z.array(z.object({ stopId: z.string(), venueId: z.string().nullable() })),
});

export const ideasInput = z.object({
  stopName: stopName,
  nearby: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  query: z.string().trim().min(3, 'Ask for something, e.g. "vegan friendly, downtown SF"').max(200),
  exclude: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  excludePlaceIds: z.array(z.string().min(1).max(300)).max(50).default([]),
});

export const reorderInput = z.object({
  direction: z.enum(['up', 'down']),
});
