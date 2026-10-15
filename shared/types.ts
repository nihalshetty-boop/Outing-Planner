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

/** The whole trip's most-available time option. */
export interface SlotLeader {
  slotId: string | null;
  slotCount: number;
}

/** One stop's most-upvoted venue, independent of other stops. */
export interface VenueLeader {
  venueId: string | null;
  venueCount: number;
}

export interface StopDTO {
  id: string;
  name: string;
  order: number;
  venues: VenueDTO[];
  finalVenueId: string | null;
  leader: VenueLeader;
}

export interface OutingView {
  id: string;
  title: string;
  description: string | null;
  status: OutingStatus;
  createdAt: string;
  slots: SlotDTO[];
  finalSlotId: string | null;
  slotLeader: SlotLeader;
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

export interface SlotInput {
  startsAt: string;
  endsAt: string;
}

export interface StopInput {
  name: string;
  venues: VenueInput[];
}

/** venueId is null only for a stop with no venues ("place not decided"). */
export interface FinalizeChoice {
  stopId: string;
  venueId: string | null;
}

export interface FinalizeInput {
  slotId: string;
  choices: FinalizeChoice[];
}

export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export type PlaceDetails = VenueInput;

/** Ask Gemini for more places for one stop. `nearby` is the addresses of the stop's current venues. */
export interface IdeasRequest {
  stopName: string;
  nearby: string[];
  query: string;
  /** Names and place ids already in the stop, so they aren't suggested again. */
  exclude: string[];
  excludePlaceIds: string[];
}

/** Socket.IO event names */
export const EVENTS = {
  join: 'outing:join',
  leave: 'outing:leave',
  updated: 'outing:updated',
} as const;
