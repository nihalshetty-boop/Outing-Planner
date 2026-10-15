import type { PlaceDetails } from '@shared/types';
import { HttpError } from '../errors';

/**
 * Thin client for Google Places API (New). Keeps the API key on the server and reshapes
 * Google's responses into our own DTOs so the browser never depends on them.
 */
const BASE = 'https://places.googleapis.com/v1';

const PRICE_LEVELS: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

const PLACE_FIELDS = ['id', 'displayName', 'formattedAddress', 'rating', 'priceLevel', 'googleMapsUri', 'photos'];

export interface PlaceResponse {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  rating?: number;
  priceLevel?: string;
  googleMapsUri?: string;
  photos?: { name: string }[];
}

export const placesEnabled = () => Boolean(process.env.GOOGLE_PLACES_API_KEY);

function apiKey(): string {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new HttpError(501, 'Places lookup is not configured');
  return key;
}

export async function google<T>(path: string, init: RequestInit & { fieldMask?: string } = {}): Promise<T> {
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

export async function toPlaceDetails(place: PlaceResponse): Promise<PlaceDetails> {
  // skipHttpRedirect returns a public googleusercontent URL, so the key never reaches the browser.
  let photoUrl: string | null = null;
  const photoName = place.photos?.[0]?.name;
  if (photoName) {
    const photo = await google<{ photoUri?: string }>(`/${photoName}/media?maxWidthPx=480&skipHttpRedirect=true`);
    photoUrl = photo.photoUri ?? null;
  }
  return {
    name: place.displayName?.text ?? 'Unnamed place',
    address: place.formattedAddress ?? null,
    placeId: place.id,
    photoUrl,
    rating: place.rating ?? null,
    priceLevel: place.priceLevel ? PRICE_LEVELS[place.priceLevel] ?? null : null,
    url: place.googleMapsUri ?? null,
  };
}

export async function placeDetails(placeId: string): Promise<PlaceDetails> {
  const place = await google<PlaceResponse>(`/places/${encodeURIComponent(placeId)}`, { fieldMask: PLACE_FIELDS.join(',') });
  return toPlaceDetails(place);
}

/** The best Places match for a free-text query ("Shizen, Mission District, San Francisco"), or null. */
export async function searchPlace(textQuery: string): Promise<PlaceDetails | null> {
  const data = await google<{ places?: PlaceResponse[] }>('/places:searchText', {
    method: 'POST',
    fieldMask: PLACE_FIELDS.map((f) => `places.${f}`).join(','),
    body: JSON.stringify({ textQuery, maxResultCount: 1 }),
  });
  const first = data.places?.[0];
  return first ? toPlaceDetails(first) : null;
}
