import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api';
import { AvailabilityHeatmap } from '../components/AvailabilityHeatmap';
import { NameGate } from '../components/NameGate';
import { ResultsPanel } from '../components/ResultsPanel';
import { VenueList } from '../components/VenueList';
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
          <NameGate outingId={id} name={name} onChange={setName} knownNames={outing.participants.map((p) => p.name)} />
        ) : (
          <p className="banner">Voting is closed. The host has locked in the plan.</p>
        )}
      </section>

      <div className="layout">
        <section className="card stack">
          <div className="section-head">
            <h2>When?</h2>
            <span className="muted small">{canVote ? 'Click the times that work for you' : open ? 'Enter your name to vote' : ''}</span>
          </div>
          <AvailabilityHeatmap
            slots={outing.slots}
            participants={outing.participants}
            mySlotIds={me.slotIds}
            leaderSlotId={open ? outing.leader.slotId : null}
            finalSlotId={outing.finalSlotId}
            disabled={!canVote}
            onToggle={(slotId) => save.mutate({ slotIds: toggle(me.slotIds, slotId), venueIds: me.venueIds })}
          />
          {save.error && <p className="error">Couldn't save: {save.error.message}</p>}
        </section>
        <ResultsPanel outing={outing} hostToken={hostToken} />
      </div>

      <VenueList
        outing={outing}
        myVenueIds={me.venueIds}
        canVote={canVote}
        onToggle={(venueId) => save.mutate({ slotIds: me.slotIds, venueIds: toggle(me.venueIds, venueId) })}
      />
    </div>
  );
}
