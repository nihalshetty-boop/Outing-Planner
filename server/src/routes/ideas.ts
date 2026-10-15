import { Router } from 'express';
import type { PlaceDetails } from '@shared/types';
import { rateLimit } from '../rateLimit';
import { askGemini, geminiEnabled } from '../services/gemini';
import { buildIdeasPrompt, looksLikeSamePlace } from '../services/ideas';
import { placesEnabled, searchPlace } from '../services/places';
import { ideasInput } from '../validation';

/**
 * Gemini suggests places for one stop; each name is then checked with a Places text search so
 * only real, findable places (with address, rating and photo) come back. Stateless: the client
 * sends the stop's context, so it works in the create form before the outing exists.
 */
export const ideasRouter = Router();

ideasRouter.get('/status', (_req, res) => {
  res.json({ enabled: geminiEnabled() && placesEnabled() });
});

const limit = rateLimit({
  max: 10,
  windowMs: 10 * 60_000,
  message: 'Too many idea requests. Try again in a few minutes.',
});

ideasRouter.post('/', limit, async (req, res) => {
  const input = ideasInput.parse(req.body);
  const names = await askGemini(buildIdeasPrompt(input));

  const found = await Promise.all(
    names.map(async (p) => {
      const place = await searchPlace([p.name, p.area].filter(Boolean).join(', '));
      return place && looksLikeSamePlace(p.name, place.name) ? place : null;
    }),
  );
  const excluded = new Set(input.exclude.map((n) => n.toLowerCase()));
  const seen = new Set(input.excludePlaceIds);
  const ideas: PlaceDetails[] = [];
  for (const place of found) {
    if (!place?.placeId || seen.has(place.placeId) || excluded.has(place.name.toLowerCase())) continue;
    seen.add(place.placeId);
    ideas.push(place);
  }
  res.json(ideas);
});
