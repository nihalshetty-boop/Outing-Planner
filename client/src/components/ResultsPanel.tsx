import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FinalizeChoice, OutingView } from '@shared/types';
import { api } from '../api';
import { formatSlot } from '../format';
import { outingKey } from '../keys';

interface Props {
  outing: OutingView;
  hostToken: string | null;
}

type Override = { slotId: string | null; venueId: string | null };

export function ResultsPanel({ outing, hostToken }: Props) {
  const queryClient = useQueryClient();
  const { stops, participants } = outing;
  // Per stop: null = "follow that stop's current leader"; the host can override before locking in.
  const [overrides, setOverrides] = useState<Record<string, Override>>({});

  const finalize = useMutation({
    mutationFn: (choices: FinalizeChoice[]) => api.finalize(outing.id, hostToken ?? '', choices),
    onSuccess: (view) => queryClient.setQueryData(outingKey(outing.id), view),
  });

  const freeCount = (slotId: string) => participants.filter((p) => p.slotIds.includes(slotId)).length;
  const voteCount = (venueId: string) => participants.filter((p) => p.venueIds.includes(venueId)).length;

  if (outing.status === 'FINALIZED') {
    return (
      <section className="card results final stack">
        <h2>🎉 It's happening</h2>
        {stops.map((stop) => {
          const slot = stop.finalSlotId ? stop.slots.find((s) => s.id === stop.finalSlotId) : undefined;
          const venue = stop.finalVenueId ? stop.venues.find((v) => v.id === stop.finalVenueId) : undefined;
          if (!slot && !venue) return null;
          return (
            <div key={stop.id} className="itinerary-stop">
              <div className="label">{stop.name}</div>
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
            </div>
          );
        })}
      </section>
    );
  }

  const choiceFor = (stopId: string): Override => overrides[stopId] ?? { slotId: null, venueId: null };

  function setChoice(stopId: string, patch: Partial<Override>) {
    setOverrides((prev) => ({ ...prev, [stopId]: { ...choiceFor(stopId), ...patch } }));
  }

  function lockIn() {
    const choices: FinalizeChoice[] = [];
    for (const stop of stops) {
      if (stop.slots.length === 0) continue;
      const override = choiceFor(stop.id);
      const slotId = override.slotId ?? stop.leader.slotId ?? stop.slots[0]?.id;
      if (!slotId) continue;
      const venueId = override.venueId ?? stop.leader.venueId ?? stop.venues[0]?.id ?? null;
      choices.push({ stopId: stop.id, slotId, venueId });
    }
    finalize.mutate(choices);
  }

  const silent = participants.filter((p) => p.slotIds.length === 0 && p.venueIds.length === 0).map((p) => p.name);

  return (
    <section className="card results stack">
      <h2>Current front-runner</h2>
      <p className="muted small">
        {participants.length} {participants.length === 1 ? 'person has' : 'people have'} responded
      </p>
      {silent.length > 0 && <p className="muted small">Haven't voted yet: {silent.join(', ')}</p>}

      {stops.map((stop) => {
        const leaderSlot = stop.leader.slotId ? stop.slots.find((s) => s.id === stop.leader.slotId) : undefined;
        const leaderVenue = stop.leader.venueId ? stop.venues.find((v) => v.id === stop.leader.venueId) : undefined;
        const override = choiceFor(stop.id);
        const slotId = override.slotId ?? stop.leader.slotId ?? stop.slots[0]?.id ?? '';
        const venueId = override.venueId ?? stop.leader.venueId ?? stop.venues[0]?.id ?? null;

        return (
          <div key={stop.id} className="itinerary-stop stack-sm">
            <div className="label">{stop.name}</div>
            <div>
              <div className="big-line">{leaderSlot ? formatSlot(leaderSlot) : '—'}</div>
              {leaderSlot && (
                <div className="muted small">
                  {stop.leader.slotCount} of {participants.length} free
                </div>
              )}
            </div>
            <div>
              <div className="big-line">{leaderVenue?.name ?? '—'}</div>
              {leaderVenue && (
                <div className="muted small">
                  {stop.leader.venueCount} vote{stop.leader.venueCount === 1 ? '' : 's'}
                </div>
              )}
            </div>

            {hostToken && stop.slots.length > 0 && (
              <div className="host-box stack-sm">
                <select value={slotId} onChange={(e) => setChoice(stop.id, { slotId: e.target.value })}>
                  {stop.slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatSlot(s)} ({freeCount(s.id)} free)
                    </option>
                  ))}
                </select>
                {stop.venues.length > 0 && (
                  <select value={venueId ?? ''} onChange={(e) => setChoice(stop.id, { venueId: e.target.value })}>
                    {stop.venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({voteCount(v.id)} votes)
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
        );
      })}

      {hostToken && (
        <div className="host-box stack-sm">
          <div className="label">Host: lock it in</div>
          <button type="button" className="primary" disabled={finalize.isPending} onClick={lockIn}>
            {finalize.isPending ? 'Locking in…' : 'Lock it in'}
          </button>
          {finalize.error && <p className="error">{finalize.error.message}</p>}
        </div>
      )}
    </section>
  );
}
