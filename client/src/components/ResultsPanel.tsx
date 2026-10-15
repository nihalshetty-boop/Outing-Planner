import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FinalizeInput, OutingView } from '@shared/types';
import { api } from '../api';
import { formatSlot, mapsUrl, routeUrl } from '../format';
import { outingKey } from '../keys';
import { lineStyle } from '../lines';

interface Props {
  outing: OutingView;
  hostToken: string | null;
}

const NOT_DECIDED = 'Place not decided';

export function ResultsPanel({ outing, hostToken }: Props) {
  const queryClient = useQueryClient();
  const { slots, stops, participants, slotLeader } = outing;
  // null = "follow the current leader"; the host can override before locking in.
  const [slotChoice, setSlotChoice] = useState<string | null>(null);
  const [venueChoices, setVenueChoices] = useState<Record<string, string>>({});

  const finalize = useMutation({
    mutationFn: (input: FinalizeInput) => api.finalize(outing.id, hostToken ?? '', input),
    onSuccess: (view) => queryClient.setQueryData(outingKey(outing.id), view),
  });

  const freeCount = (slotId: string) => participants.filter((p) => p.slotIds.includes(slotId)).length;
  const voteCount = (venueId: string) => participants.filter((p) => p.venueIds.includes(venueId)).length;

  if (outing.status === 'FINALIZED') {
    const slot = slots.find((s) => s.id === outing.finalSlotId);
    const decided = stops.flatMap((s) => s.venues.filter((v) => v.id === s.finalVenueId));
    return (
      <section className="card results final stack">
        <h2>🎉 It's happening</h2>
        {slot && (
          <div>
            <p className="big-line">{formatSlot(slot)}</p>
            <p className="muted small">
              {freeCount(slot.id)} of {participants.length} can make it
            </p>
          </div>
        )}
        <ol className="itinerary">
          {stops.map((stop, i) => {
            const venue = stop.venues.find((v) => v.id === stop.finalVenueId);
            return (
              <li key={stop.id} className="itinerary-stop" style={lineStyle(i)}>
                <span className="roundel" aria-hidden>
                  {i + 1}
                </span>
                <div className="label">{stop.name}</div>
                {venue ? (
                  <p className="big-line">
                    <a href={mapsUrl(venue)} target="_blank" rel="noreferrer">
                      {venue.name}
                    </a>
                    {venue.address && <span className="muted small"> · {venue.address}</span>}
                  </p>
                ) : (
                  <p className="muted">{NOT_DECIDED}</p>
                )}
              </li>
            );
          })}
        </ol>
        <div className="row">
          <a className="button secondary" href={`/api/outings/${outing.id}/calendar.ics`} download>
            Add to calendar
          </a>
          {decided.length > 0 && (
            <a className="button secondary" href={routeUrl(decided)} target="_blank" rel="noreferrer">
              Open route in Google Maps
            </a>
          )}
        </div>
      </section>
    );
  }

  const silent = participants.filter((p) => p.slotIds.length === 0 && p.venueIds.length === 0).map((p) => p.name);
  const leaderSlot = slots.find((s) => s.id === slotLeader.slotId);
  const slotId = slotChoice ?? slotLeader.slotId ?? slots[0]?.id ?? '';
  const venueFor = (stopId: string) => {
    const stop = stops.find((s) => s.id === stopId)!;
    return venueChoices[stopId] ?? stop.leader.venueId ?? stop.venues[0]?.id ?? null;
  };

  function lockIn() {
    finalize.mutate({ slotId, choices: stops.map((s) => ({ stopId: s.id, venueId: venueFor(s.id) })) });
  }

  return (
    <section className="card results board stack">
      <h2>Current front-runner</h2>
      <p className="muted small">
        {participants.length} {participants.length === 1 ? 'person has' : 'people have'} responded
      </p>
      {silent.length > 0 && <p className="muted small">Haven't voted yet: {silent.join(', ')}</p>}

      <div className="stack-sm">
        <div className="label">When</div>
        <div className="big-line">{leaderSlot ? formatSlot(leaderSlot) : '—'}</div>
        {leaderSlot && (
          <div className="muted small">
            {slotLeader.slotCount} of {participants.length} free
          </div>
        )}
        {hostToken && (
          <select value={slotId} onChange={(e) => setSlotChoice(e.target.value)}>
            {slots.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSlot(s)} ({freeCount(s.id)} free)
              </option>
            ))}
          </select>
        )}
      </div>

      {stops.map((stop, i) => {
        const leaderVenue = stop.venues.find((v) => v.id === stop.leader.venueId);
        const venueId = venueFor(stop.id);
        return (
          <div key={stop.id} className="board-stop stack-sm" style={lineStyle(i)}>
            <div className="label">
              <span className="roundel" aria-hidden>
                {i + 1}
              </span>
              {stop.name}
            </div>
            {stop.venues.length === 0 ? (
              <div className="muted">{NOT_DECIDED}</div>
            ) : (
              <>
                <div className="big-line">{leaderVenue?.name ?? '—'}</div>
                {leaderVenue && (
                  <div className="muted small">
                    {stop.leader.venueCount} vote{stop.leader.venueCount === 1 ? '' : 's'}
                  </div>
                )}
                {hostToken && (
                  <select value={venueId ?? ''} onChange={(e) => setVenueChoices({ ...venueChoices, [stop.id]: e.target.value })}>
                    {stop.venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({voteCount(v.id)} votes)
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>
        );
      })}

      {hostToken && (
        <div className="host-box stack-sm">
          <div className="label">Host: lock it in</div>
          <button type="button" className="primary" disabled={!slotId || finalize.isPending} onClick={lockIn}>
            {finalize.isPending ? 'Locking in…' : 'Lock it in'}
          </button>
          {finalize.error && <p className="error">{finalize.error.message}</p>}
        </div>
      )}
    </section>
  );
}
