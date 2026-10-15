import { Router } from 'express';
import type { PlaceSuggestion } from '@shared/types';
import { google, placeDetails, placesEnabled } from '../services/places';

/** Places proxy for venue search in the UI; the Google calls live in services/places. */
export const placesRouter = Router();

placesRouter.get('/status', (_req, res) => {
  res.json({ enabled: placesEnabled() });
});

interface AutocompleteResponse {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
      text?: { text: string };
    };
  }[];
}

placesRouter.get('/autocomplete', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.json([]);
    return;
  }
  const data = await google<AutocompleteResponse>('/places:autocomplete', {
    method: 'POST',
    body: JSON.stringify({ input: q }),
  });
  const suggestions: PlaceSuggestion[] = (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p) => p !== undefined)
    .map((p) => ({
      placeId: p.placeId,
      mainText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
    }));
  res.json(suggestions);
});

placesRouter.get('/details/:placeId', async (req, res) => {
  res.json(await placeDetails(req.params.placeId));
});
