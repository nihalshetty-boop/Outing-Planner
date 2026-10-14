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

/** One stop's own front-runner: most-available time and most-upvoted venue, independent of other stops. */
export interface StopLeader {
  slotId: string | null;
  slotCount: number;
  venueId: string | null;
  venueCount: number;
}

export interface StopDTO {
  id: string;
  name: string;
  order: number;
  slots: SlotDTO[];
  venues: VenueDTO[];
  finalSlotId: string | null;
  finalVenueId: string | null;
  leader: StopLeader;
}

export interface OutingView {
  id: string;
  title: string;
  description: string | null;
  status: OutingStatus;
  createdAt: string;
  stops: StopDTO[];
  participants: ParticipantDTO[];
  participantCount: number;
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

export interface StopInput {
  name: string;
  slots: { startsAt: string; endsAt: string }[];
  venues: VenueInput[];
}

export interface FinalizeChoice {
  stopId: string;
  slotId: string;
  venueId: string | null;
}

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
