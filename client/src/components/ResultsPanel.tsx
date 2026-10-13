import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { OutingView } from '@shared/types';
import { api } from '../api';
import { formatSlot } from '../format';
import { outingKey } from '../keys';

interface Props {
  outing: OutingView;
  hostToken: string | null;
}

export function ResultsPanel({ outing, hostToken }: Props) {
  const queryClient = useQueryClient();
  const { leader, participants } = outing;
  // null = "follow the current leader"; the host can override before locking in.
  const [slotChoice, setSlotChoice] = useState<string | null>(null);
  const [venueChoice, setVenueChoice] = useState<string | null>(null);

  const finalize = useMutation({
    mutationFn: ({ slotId, venueId }: { slotId: string; venueId: string | null }) =>
      api.finalize(outing.id, hostToken ?? '', slotId, venueId),
    onSuccess: (view) => queryClient.setQueryData(outingKey(outing.id), view),
  });

  const slotById = new Map(outing.slots.map((s) => [s.id, s]));
  const venueById = new Map(outing.venues.map((v) => [v.id, v]));
  const freeCount = (slotId: string) => participants.filter((p) => p.slotIds.includes(slotId)).length;
  const voteCount = (venueId: string) => participants.filter((p) => p.venueIds.includes(venueId)).length;

  if (outing.status === 'FINALIZED') {
    const slot = outing.finalSlotId ? slotById.get(outing.finalSlotId) : undefined;
    const venue = outing.finalVenueId ? venueById.get(outing.finalVenueId) : undefined;
    return (
      <section className="card results final">
        <h2>🎉 It's happening</h2>
        {slot && <p className="big-line">{formatSlot(slot)}</p>}
        {venue && (
          <p className="big-line">
            {venue.name}
            {venue.address && <span className="muted small"> · {venue.address}</span>}
          </p>
        )}
        {slot && (
          <p className="muted small">
            {freeCount(slot.id)} of {participants.length} can make it
          </p>
        )}
      </section>
    );
  }

  const leaderSlot = leader.slotId ? slotById.get(leader.slotId) : undefined;
  const leaderVenue = leader.venueId ? venueById.get(leader.venueId) : undefined;
  const slotId = slotChoice ?? leader.slotId ?? outing.slots[0]?.id ?? '';
  const venueId = venueChoice ?? leader.venueId ?? outing.venues[0]?.id ?? null;

  return (
    <section className="card results stack">
      <h2>Current front-runner</h2>
      <p className="muted small">
        {participants.length} {participants.length === 1 ? 'person has' : 'people have'} responded
      </p>
      <div>
        <div className="label">When</div>
        <div className="big-line">{leaderSlot ? formatSlot(leaderSlot) : '—'}</div>
        {leaderSlot && (
          <div className="muted small">
            {leader.slotCount} of {leader.participantCount} free
          </div>
        )}
      </div>
      <div>
        <div className="label">Where</div>
        <div className="big-line">{leaderVenue?.name ?? '—'}</div>
        {leaderVenue && (
          <div className="muted small">
            {leader.venueCount} vote{leader.venueCount === 1 ? '' : 's'}
          </div>
        )}
      </div>

      {hostToken && (
        <div className="host-box stack-sm">
          <div className="label">Host: lock it in</div>
          <select value={slotId} onChange={(e) => setSlotChoice(e.target.value)}>
            {outing.slots.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSlot(s)} ({freeCount(s.id)} free)
              </option>
            ))}
          </select>
          {outing.venues.length > 0 && (
            <select value={venueId ?? ''} onChange={(e) => setVenueChoice(e.target.value)}>
              {outing.venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({voteCount(v.id)} votes)
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="primary"
            disabled={!slotId || finalize.isPending}
            onClick={() => finalize.mutate({ slotId, venueId })}
          >
            {finalize.isPending ? 'Locking in…' : 'Lock it in'}
          </button>
          {finalize.error && <p className="error">{finalize.error.message}</p>}
        </div>
      )}
    </section>
  );
}
