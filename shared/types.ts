// DTOs shared by the API and the React client. Type-only: nothing here exists at runtime.

export type OutingStatus = 'OPEN' | 'FINALIZED';

export interface SlotDTO {
  id: string;
  startsAt: string; // ISO 8601
  endsAt: string;
}

export interface VenueDTO {
  id: string;
  name: string;
  address: string | null;
  placeId: string | null;
  photoUrl: string | null;
  rating: number | null;
  priceLevel: number | null; // 0 (free) – 4 (very expensive)
  url: string | null;
}

export interface ParticipantDTO {
  name: string;
  slotIds: string[];
  venueIds: string[];
}

export interface Leader {
  participantCount: number;
  slotId: string | null;
  slotCount: number;
  venueId: string | null;
  venueCount: number;
}

export interface OutingView {
  id: string;
  title: string;
  description: string | null;
  status: OutingStatus;
  finalSlotId: string | null;
  finalVenueId: string | null;
  createdAt: string;
  slots: SlotDTO[];
  venues: VenueDTO[];
  participants: ParticipantDTO[];
  leader: Leader;
}

export interface CreateOutingResponse {
  outing: OutingView;
  hostToken: string;
}

export interface Selection {
  slotIds: string[];
  venueIds: string[];
}

export type VenueInput = Omit<VenueDTO, 'id'>;

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export type PlaceDetails = VenueInput;

/** Socket.IO event names */
export const EVENTS = {
  join: 'outing:join',
  leave: 'outing:leave',
  updated: 'outing:updated',
} as const;
