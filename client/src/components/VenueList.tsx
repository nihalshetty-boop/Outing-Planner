import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ParticipantDTO, VenueDTO, VenueInput } from '@shared/types';
import { api } from '../api';
import { outingKey } from '../keys';
import { VenueCard } from './VenueCard';
import { VenueForm } from './VenueForm';

type SortKey = 'votes' | 'rating' | 'price';

interface Props {
  outingId: string;
  stopId: string;
  status: 'OPEN' | 'FINALIZED';
  venues: VenueDTO[];
  participants: ParticipantDTO[];
  leaderVenueId: string | null;
  finalVenueId: string | null;
  myVenueIds: string[];
  canVote: boolean;
  onToggle: (venueId: string) => void;
}

export function VenueList({
  outingId,
  stopId,
  status,
  venues: stopVenues,
  participants,
  leaderVenueId,
  finalVenueId,
  myVenueIds,
  canVote,
  onToggle,
}: Props) {
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<SortKey>('votes');
  const [onlyMine, setOnlyMine] = useState(false);
  const [adding, setAdding] = useState(false);
  const open = status === 'OPEN';

  const addVenue = useMutation({
    mutationFn: (venue: VenueInput) => api.addVenue(outingId, stopId, venue),
    onSuccess: (view) => {
      queryClient.setQueryData(outingKey(outingId), view);
      setAdding(false);
    },
  });

  const votersOf = (venueId: string) => participants.filter((p) => p.venueIds.includes(venueId)).map((p) => p.name);

  const venues = stopVenues
    .map((v, index) => ({ venue: v, voters: votersOf(v.id), index }))
    .filter(({ venue }) => !onlyMine || myVenueIds.includes(venue.id))
    .sort((a, b) => {
      // Missing rating/price sort last; ties fall back to suggestion order.
      const diff =
        sort === 'votes'
          ? b.voters.length - a.voters.length
          : sort === 'rating'
            ? (b.venue.rating ?? -1) - (a.venue.rating ?? -1)
            : (a.venue.priceLevel ?? 99) - (b.venue.priceLevel ?? 99);
      return diff || a.index - b.index;
    });

  return (
    <div className="stack">
      <div className="section-head">
        <div className="label">Where?</div>
        <div className="row">
          <label className="inline">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="votes">Most votes</option>
              <option value="rating">Rating</option>
              <option value="price">Cheapest</option>
            </select>
          </label>
          <label className="inline">
            <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
            My votes only
          </label>
        </div>
      </div>

      {venues.length === 0 && <p className="muted">{onlyMine ? "You haven't voted for any venues yet." : 'No venues suggested yet.'}</p>}
      <div className="venue-grid">
        {venues.map(({ venue, voters }) => (
          <VenueCard
            key={venue.id}
            venue={venue}
            voters={voters}
            voted={myVenueIds.includes(venue.id)}
            leading={venue.id === leaderVenueId}
            isFinal={venue.id === finalVenueId}
            disabled={!canVote}
            onToggle={() => onToggle(venue.id)}
          />
        ))}
      </div>

      {open &&
        (adding ? (
          <>
            <VenueForm submitLabel="Suggest venue" busy={addVenue.isPending} onSubmit={(v) => addVenue.mutateAsync(v).then(() => {})} onCancel={() => setAdding(false)} />
            {addVenue.error && <p className="error">{addVenue.error.message}</p>}
          </>
        ) : (
          <button type="button" className="ghost add" onClick={() => setAdding(true)}>
            + Suggest a venue
          </button>
        ))}
    </div>
  );
}
