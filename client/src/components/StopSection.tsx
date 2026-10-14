import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { OutingStatus, ParticipantDTO, StopDTO } from '@shared/types';
import { api } from '../api';
import { outingKey } from '../keys';
import { AvailabilityHeatmap } from './AvailabilityHeatmap';
import { nextFriday, parseStopSlots, type SlotRow } from './StopEditor';
import { VenueList } from './VenueList';

interface Props {
  outingId: string;
  status: OutingStatus;
  stop: StopDTO;
  participants: ParticipantDTO[];
  mySlotIds: string[];
  myVenueIds: string[];
  canVote: boolean;
  isFirst: boolean;
  isLast: boolean;
  onReorder: (direction: 'up' | 'down') => void;
  onToggleSlot: (slotId: string) => void;
  onToggleVenue: (venueId: string) => void;
}

/** One leg of the trip: its own time grid and its own venue list. */
export function StopSection({
  outingId,
  status,
  stop,
  participants,
  mySlotIds,
  myVenueIds,
  canVote,
  isFirst,
  isLast,
  onReorder,
  onToggleSlot,
  onToggleVenue,
}: Props) {
  const open = status === 'OPEN';
  const queryClient = useQueryClient();
  const [addingSlot, setAddingSlot] = useState(false);
  const [draftSlot, setDraftSlot] = useState<SlotRow>({ date: nextFriday(), start: '19:00', end: '21:00' });

  const addSlot = useMutation({
    mutationFn: () => {
      const parsed = parseStopSlots({ name: stop.name, slots: [draftSlot], venues: [] });
      if (typeof parsed === 'string') throw new Error(parsed);
      const [{ startsAt, endsAt }] = parsed;
      return api.addSlot(outingId, stop.id, { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() });
    },
    onSuccess: (view) => {
      queryClient.setQueryData(outingKey(outingId), view);
      setAddingSlot(false);
    },
  });

  return (
    <section className="card stack stop-section">
      <div className="section-head">
        <h2>
          {stop.name}
          {open && (
            <span className="reorder">
              <button type="button" className="ghost" aria-label={`Move ${stop.name} up`} disabled={isFirst} onClick={() => onReorder('up')}>
                ↑
              </button>
              <button type="button" className="ghost" aria-label={`Move ${stop.name} down`} disabled={isLast} onClick={() => onReorder('down')}>
                ↓
              </button>
            </span>
          )}
        </h2>
        <span className="muted small">{canVote ? 'Click the times that work for you' : open ? 'Enter your name to vote' : ''}</span>
      </div>
      <AvailabilityHeatmap
        slots={stop.slots}
        participants={participants}
        mySlotIds={mySlotIds}
        leaderSlotId={open ? stop.leader.slotId : null}
        finalSlotId={stop.finalSlotId}
        disabled={!canVote}
        onToggle={onToggleSlot}
      />
      {open &&
        (addingSlot ? (
          <div className="row slot-row">
            <input type="date" required value={draftSlot.date} onChange={(e) => setDraftSlot({ ...draftSlot, date: e.target.value })} />
            <input type="time" required value={draftSlot.start} onChange={(e) => setDraftSlot({ ...draftSlot, start: e.target.value })} />
            <span className="muted">to</span>
            <input type="time" required value={draftSlot.end} onChange={(e) => setDraftSlot({ ...draftSlot, end: e.target.value })} />
            <button type="button" className="secondary" disabled={addSlot.isPending} onClick={() => addSlot.mutate()}>
              {addSlot.isPending ? 'Adding…' : 'Add time'}
            </button>
            <button type="button" className="ghost" onClick={() => setAddingSlot(false)}>
              Cancel
            </button>
            {addSlot.error && <p className="error">{addSlot.error.message}</p>}
          </div>
        ) : (
          <button type="button" className="ghost" onClick={() => setAddingSlot(true)}>
            + Add a time
          </button>
        ))}
      <VenueList
        outingId={outingId}
        stopId={stop.id}
        status={status}
        venues={stop.venues}
        participants={participants}
        leaderVenueId={open ? stop.leader.venueId : null}
        finalVenueId={stop.finalVenueId}
        myVenueIds={myVenueIds}
        canVote={canVote}
        onToggle={onToggleVenue}
      />
    </section>
  );
}
