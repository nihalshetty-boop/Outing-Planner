import type {
  CreateOutingResponse,
  FinalizeInput,
  IdeasRequest,
  OutingView,
  PlaceDetails,
  PlaceSuggestion,
  Selection,
  SlotInput,
  StopInput,
  VenueInput,
} from '@shared/types';
import { socket } from './socket';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      // Lets the server skip echoing our own change back to us over the socket.
      ...(socket.id ? { 'X-Socket-Id': socket.id } : {}),
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText);
  return body as T;
}

export interface CreateOutingInput {
  title: string;
  description: string;
  slots: SlotInput[];
  stops: StopInput[];
}

export const api = {
  getOuting: (id: string) => request<OutingView>(`/outings/${id}`),

  createOuting: (input: CreateOutingInput) =>
    request<CreateOutingResponse>('/outings', { method: 'POST', body: JSON.stringify(input) }),

  saveResponse: async (id: string, name: string, selection: Selection, secret: string | null) => {
    const res = await fetch(`/api/outings/${id}/participants/${encodeURIComponent(name)}/response`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(socket.id ? { 'X-Socket-Id': socket.id } : {}),
        ...(secret ? { 'X-Participant-Secret': secret } : {}),
      },
      body: JSON.stringify(selection),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText);
    // Only present the first time this name is claimed; the client must store and replay it.
    const issuedSecret = res.headers.get('x-participant-secret');
    return { view: body as OutingView, issuedSecret };
  },

  addSlot: (id: string, slot: SlotInput) =>
    request<OutingView>(`/outings/${id}/slots`, { method: 'POST', body: JSON.stringify(slot) }),

  addVenue: (id: string, stopId: string, venue: VenueInput) =>
    request<OutingView>(`/outings/${id}/stops/${stopId}/venues`, { method: 'POST', body: JSON.stringify(venue) }),

  addStop: (id: string, stop: StopInput) =>
    request<OutingView>(`/outings/${id}/stops`, { method: 'POST', body: JSON.stringify(stop) }),

  reorderStop: (id: string, stopId: string, direction: 'up' | 'down') =>
    request<OutingView>(`/outings/${id}/stops/${stopId}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),

  finalize: (id: string, hostToken: string, input: FinalizeInput) =>
    request<OutingView>(`/outings/${id}/finalize`, {
      method: 'POST',
      headers: { 'X-Host-Token': hostToken },
      body: JSON.stringify(input),
    }),

  placesStatus: () => request<{ enabled: boolean }>('/places/status'),

  ideasStatus: () => request<{ enabled: boolean }>('/ideas/status'),

  ideas: (req: IdeasRequest) => request<PlaceDetails[]>('/ideas', { method: 'POST', body: JSON.stringify(req) }),

  placesAutocomplete: (q: string) =>
    request<PlaceSuggestion[]>(`/places/autocomplete?q=${encodeURIComponent(q)}`),

  placeDetails: (placeId: string) => request<PlaceDetails>(`/places/details/${encodeURIComponent(placeId)}`),
};
