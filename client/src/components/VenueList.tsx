import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { OutingView } from '@shared/types';
import { api } from '../api';
import { outingKey } from '../keys';
import { VenueCard } from './VenueCard';
import { VenueForm } from './VenueForm';

type SortKey = 'votes' | 'rating' | 'price';

interface Props {
  outing: OutingView;
  myVenueIds: string[];
  canVote: boolean;
  onToggle: (venueId: string) => void;
}

export function VenueList({ outing, myVenueIds, canVote, onToggle }: Props) {
  const queryClient = useQueryClient();
  const [sort, setSort] = useState<SortKey>('votes');
  const [onlyMine, setOnlyMine] = useState(false);
  const [adding, setAdding] = useState(false);
  const open = outing.status === 'OPEN';

  const addVenue = useMutation({
    mutationFn: (venue: Parameters<typeof api.addVenue>[1]) => api.addVenue(outing.id, venue),
    onSuccess: (view) => {
      queryClient.setQueryData(outingKey(outing.id), view);
      setAdding(false);
    },
  });

  const votersOf = (venueId: string) => outing.participants.filter((p) => p.venueIds.includes(venueId)).map((p) => p.name);

  const venues = outing.venues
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
    <section className="card stack">
      <div className="section-head">
        <h2>Where?</h2>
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
            leading={venue.id === outing.leader.venueId}
            isFinal={venue.id === outing.finalVenueId}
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
          <button type="button" className="ghost" onClick={() => setAdding(true)}>
            + Suggest a venue
          </button>
        ))}
    </section>
  );
}
