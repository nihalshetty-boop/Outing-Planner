import { Router } from 'express';
import type { PlaceDetails, PlaceSuggestion } from '@shared/types';
import { HttpError } from '../errors';

/**
 * Thin proxy over Google Places API (New). Keeps the API key on the server and
 * reshapes Google's responses into our own DTOs so the client never depends on them.
 */
export const placesRouter = Router();

const BASE = 'https://places.googleapis.com/v1';

const PRICE_LEVELS: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function apiKey(): string {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new HttpError(501, 'Places lookup is not configured');
  return key;
}

async function google<T>(path: string, init: RequestInit & { fieldMask?: string } = {}): Promise<T> {
  const { fieldMask, headers, ...rest } = init;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey(),
      ...(fieldMask ? { 'X-Goog-FieldMask': fieldMask } : {}),
      ...headers,
    },
  });
  if (!res.ok) {
    console.error('Places API error', res.status, await res.text());
    throw new HttpError(502, 'Places lookup failed');
  }
  return res.json() as Promise<T>;
}

placesRouter.get('/status', (_req, res) => {
  res.json({ enabled: Boolean(process.env.GOOGLE_PLACES_API_KEY) });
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

interface PlaceResponse {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  rating?: number;
  priceLevel?: string;
  googleMapsUri?: string;
  photos?: { name: string }[];
}

placesRouter.get('/details/:placeId', async (req, res) => {
  const placeId = encodeURIComponent(req.params.placeId);
  const place = await google<PlaceResponse>(`/places/${placeId}`, {
    fieldMask: 'id,displayName,formattedAddress,rating,priceLevel,googleMapsUri,photos',
  });

  // skipHttpRedirect returns a public googleusercontent URL, so the key never reaches the browser.
  let photoUrl: string | null = null;
  const photoName = place.photos?.[0]?.name;
  if (photoName) {
    const photo = await google<{ photoUri?: string }>(`/${photoName}/media?maxWidthPx=480&skipHttpRedirect=true`);
    photoUrl = photo.photoUri ?? null;
  }

  const details: PlaceDetails = {
    name: place.displayName?.text ?? 'Unnamed place',
    address: place.formattedAddress ?? null,
    placeId: place.id,
    photoUrl,
    rating: place.rating ?? null,
    priceLevel: place.priceLevel ? PRICE_LEVELS[place.priceLevel] ?? null : null,
    url: place.googleMapsUri ?? null,
  };
  res.json(details);
});
