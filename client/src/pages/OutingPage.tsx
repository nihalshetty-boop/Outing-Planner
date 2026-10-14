import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { Selection } from '@shared/types';
import { api, ApiError } from '../api';
import { NameGate } from '../components/NameGate';
import { ResultsPanel } from '../components/ResultsPanel';
import { emptyStopDraft, parseStopSlots, StopEditor, type StopDraft } from '../components/StopEditor';
import { StopSection } from '../components/StopSection';
import { outingKey } from '../keys';
import { useOuting, useSaveResponse } from '../queries';
import { useOutingSocket } from '../socket';
import { storage } from '../storage';

const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

export function OutingPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [name, setName] = useState(() => storage.getName(id));
  const [hostToken, setHostToken] = useState(() => storage.getHostToken(id));
  const [copied, setCopied] = useState(false);
  const [addingStop, setAddingStop] = useState(false);
  const [newStop, setNewStop] = useState<StopDraft>(emptyStopDraft());
  const [stopError, setStopError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // "?host=<token>" turns this browser into the host (used by the seeded demo link).
  useEffect(() => {
    const token = params.get('host');
    if (!token) return;
    storage.setHostToken(id, token);
    setHostToken(token);
    setParams({}, { replace: true });
  }, [id, params, setParams]);

  const { data: outing, error, isPending } = useOuting(id);
  useOutingSocket(id);
  const save = useSaveResponse(id, name);

  const addStop = useMutation({
    mutationFn: (stop: StopDraft) => {
      const parsed = parseStopSlots(stop);
      if (typeof parsed === 'string') throw new Error(parsed);
      return api.addStop(id, {
        name: stop.name.trim(),
        slots: parsed.map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() })),
        venues: stop.venues,
      });
    },
    onSuccess: (view) => {
      queryClient.setQueryData(outingKey(id), view);
      setAddingStop(false);
      setNewStop(emptyStopDraft());
      setStopError(null);
    },
    onError: (e) => setStopError(e.message),
  });

  const reorderStop = useMutation({
    mutationFn: (args: { stopId: string; direction: 'up' | 'down' }) => api.reorderStop(id, args.stopId, args.direction),
    onSuccess: (view) => queryClient.setQueryData(outingKey(id), view),
  });

  /**
   * Claims a name as soon as it's entered, not just on the first vote — otherwise someone who
   * types their name and leaves never reaches the server, and "who hasn't voted" can't see them.
   * `name` is passed as a mutation variable (not read from the `name` state) so this can't race
   * the closure in `useSaveResponse`, which is parameterized by the current `name` separately.
   */
  const join = useMutation({
    mutationFn: ({ name: joinName, selection }: { name: string; selection: Selection }) =>
      api.saveResponse(id, joinName, selection, storage.getSecret(id, joinName)),
    onSuccess: ({ view, issuedSecret }, { name: joinName }) => {
      if (issuedSecret) storage.setSecret(id, joinName, issuedSecret);
      queryClient.setQueryData(outingKey(id), view);
    },
  });

  if (isPending) return <p className="muted">Loading…</p>;
  if (error) {
    return <p className="error">{error instanceof ApiError && error.status === 404 ? 'This outing does not exist.' : error.message}</p>;
  }

  const open = outing.status === 'OPEN';
  const canVote = open && !!name;
  const me = outing.participants.find((p) => p.name === name) ?? { slotIds: [], venueIds: [] };

  const shareUrl = `${window.location.origin}/o/${outing.id}`;
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the link is visible to copy by hand */
    }
  }

  function submitNewStop() {
    setStopError(null);
    addStop.mutate(newStop);
  }

  const handleNameChange = (newName: string) => {
    setName(newName);
    const existing = outing.participants.find((p) => p.name === newName);
    join.mutate({ name: newName, selection: { slotIds: existing?.slotIds ?? [], venueIds: existing?.venueIds ?? [] } });
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="section-head">
          <div>
            <h1>{outing.title}</h1>
            {outing.description && <p className="muted">{outing.description}</p>}
          </div>
          <div className="share">
            <code>{shareUrl}</code>
            <button type="button" className="secondary" onClick={copyLink}>
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        </div>
        {open ? (
          <NameGate outingId={id} name={name} onChange={handleNameChange} knownNames={outing.participants.map((p) => p.name)} />
        ) : (
          <p className="banner">Voting is closed. The host has locked in the plan.</p>
        )}
        {join.error && <p className="error">Couldn't save your name: {join.error.message}</p>}
      </section>

      <div className="layout">
        <div className="stack">
          {outing.stops.map((stop, i) => (
            <div key={stop.id} className="stack">
              <StopSection
                outingId={outing.id}
                status={outing.status}
                stop={stop}
                participants={outing.participants}
                mySlotIds={me.slotIds}
                myVenueIds={me.venueIds}
                canVote={canVote}
                isFirst={i === 0}
                isLast={i === outing.stops.length - 1}
                onReorder={(direction) => reorderStop.mutate({ stopId: stop.id, direction })}
                onToggleSlot={(slotId) => save.mutate({ slotIds: toggle(me.slotIds, slotId), venueIds: me.venueIds })}
                onToggleVenue={(venueId) => save.mutate({ slotIds: me.slotIds, venueIds: toggle(me.venueIds, venueId) })}
              />
              {save.error && <p className="error">Couldn't save: {save.error.message}</p>}
            </div>
          ))}

          {open &&
            (addingStop ? (
              <section className="card stack">
                <h2>New stop</h2>
                <label>
                  Name
                  <input
                    required
                    maxLength={80}
                    placeholder="e.g. Park hangout"
                    value={newStop.name}
                    onChange={(e) => setNewStop({ ...newStop, name: e.target.value })}
                  />
                </label>
                <StopEditor stop={newStop} onChange={setNewStop} />
                {(stopError || addStop.error) && <p className="error">{stopError ?? addStop.error?.message}</p>}
                <div className="actions">
                  <button type="button" className="secondary" disabled={addStop.isPending || !newStop.name.trim()} onClick={submitNewStop}>
                    {addStop.isPending ? 'Adding…' : 'Add stop'}
                  </button>
                  <button type="button" className="ghost" onClick={() => setAddingStop(false)}>
                    Cancel
                  </button>
                </div>
              </section>
            ) : (
              <button type="button" className="ghost" onClick={() => setAddingStop(true)}>
                + Add a stop
              </button>
            ))}
        </div>

        <ResultsPanel outing={outing} hostToken={hostToken} />
      </div>
    </div>
  );
}
