import { useEffect, useRef, useState } from 'react';
import type { PlaceDetails } from '@shared/types';
import { api } from '../api';
import { formatPrice, mapsUrl } from '../format';

export interface IdeasStop {
  key: string;
  name: string;
  venues: { name: string; address: string | null; placeId: string | null }[];
}

interface Turn {
  id: number;
  stopKey: string;
  stopName: string;
  query: string;
  status: 'loading' | 'done' | 'error';
  error?: string;
  results: PlaceDetails[];
  added: string[];
}

// Checked once per page load; hidden entirely when the server has no Gemini or Places key.
let availability: Promise<boolean> | undefined;
export function useIdeasAvailable() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    (availability ??= api.ideasStatus().then((s) => s.enabled, () => false)).then((ok) => active && setEnabled(ok));
    return () => {
      active = false;
    };
  }, []);
  return enabled;
}

const EXAMPLES = ['More like this nearby', 'Cheaper options', 'Open late', 'Good for groups'];

interface Props {
  stops: IdeasStop[];
  /** The stop the drawer was opened from; null means closed. */
  activeKey: string | null;
  onClose: () => void;
  onSuggest: (stopKey: string, venue: PlaceDetails) => Promise<void>;
}

/**
 * Gemini ideas for one stop at a time. The thread lives only in this component, which stays
 * mounted while closed so reopening keeps it. Each turn remembers its own stop, so "Suggest"
 * always lands where it was asked, even after switching stops.
 */
export function IdeasDrawer({ stops, activeKey, onClose, onSuggest }: Props) {
  const [query, setQuery] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [adding, setAdding] = useState<string | null>(null);
  const nextId = useRef(1);

  const stop = stops.find((s) => s.key === activeKey);
  if (!stop) return null;

  const update = (id: number, patch: Partial<Turn>) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  async function ask(e?: { preventDefault(): void }) {
    e?.preventDefault();
    const text = query.trim();
    if (text.length < 3 || !stop) return;
    const id = nextId.current++;
    setTurns((ts) => [{ id, stopKey: stop.key, stopName: stop.name, query: text, status: 'loading', results: [], added: [] }, ...ts]);
    setQuery('');
    try {
      const results = await api.ideas({
        stopName: stop.name,
        nearby: stop.venues.flatMap((v) => (v.address ? [v.address] : [])),
        query: text,
        exclude: stop.venues.map((v) => v.name),
        excludePlaceIds: stop.venues.flatMap((v) => (v.placeId ? [v.placeId] : [])),
      });
      update(id, { status: 'done', results });
    } catch (err) {
      update(id, { status: 'error', error: err instanceof Error ? err.message : 'Something went wrong' });
    }
  }

  async function suggest(turn: Turn, venue: PlaceDetails) {
    const cardKey = `${turn.id}:${venue.placeId}`;
    setAdding(cardKey);
    try {
      await onSuggest(turn.stopKey, venue);
      setTurns((ts) => ts.map((t) => (t.id === turn.id ? { ...t, added: [...t.added, venue.placeId ?? ''] } : t)));
    } catch (err) {
      update(turn.id, { error: err instanceof Error ? err.message : 'Could not add it' });
    } finally {
      setAdding(null);
    }
  }

  return (
    <aside className="drawer stack" aria-label={`Ideas for ${stop.name}`}>
      <div className="section-head">
        <h2>✨ Ideas for {stop.name}</h2>
        <button type="button" className="ghost" aria-label="Close ideas" onClick={onClose}>
          ✕
        </button>
      </div>

      <form className="stack-sm" onSubmit={ask}>
        <textarea
          rows={2}
          maxLength={200}
          placeholder="e.g. more vegan-friendly options in downtown SF"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) ask(e);
          }}
        />
        <div className="row">
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" className="ghost small" onClick={() => setQuery(ex)}>
              {ex}
            </button>
          ))}
        </div>
        <button type="submit" className="primary" disabled={query.trim().length < 3}>
          Ask
        </button>
        <p className="hint">Gemini suggests 3 real places for this stop. Suggest one to add it for everyone to vote on.</p>
      </form>

      {turns.map((turn) => {
        const target = stops.find((s) => s.key === turn.stopKey);
        return (
          <section key={turn.id} className="stack-sm">
            <div className="label">
              {turn.stopName} · “{turn.query}”
            </div>
            {turn.status === 'loading' && <p className="muted small">Thinking…</p>}
            {turn.status === 'done' && turn.results.length === 0 && (
              <p className="muted small">No places found. Try adding an area, e.g. “in downtown SF”.</p>
            )}
            {turn.error && <p className="error small">{turn.error}</p>}
            {turn.results.map((venue) => {
              const cardKey = `${turn.id}:${venue.placeId}`;
              const added = turn.added.includes(venue.placeId ?? '') || !!target?.venues.some((v) => v.placeId === venue.placeId);
              const price = formatPrice(venue.priceLevel);
              return (
                <article key={cardKey} className="idea-card">
                  {venue.photoUrl ? (
                    <img src={venue.photoUrl} alt="" loading="lazy" />
                  ) : (
                    <div className="photo-placeholder" aria-hidden>
                      {venue.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="venue-body">
                    <a href={mapsUrl(venue)} target="_blank" rel="noreferrer">
                      <strong>{venue.name}</strong>
                    </a>
                    {venue.address && <span className="muted small">{venue.address}</span>}
                    <span className="small">
                      {venue.rating !== null && `★ ${venue.rating.toFixed(1)}`}
                      {venue.rating !== null && price && ' · '}
                      {price}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    disabled={added || !target || adding === cardKey}
                    onClick={() => suggest(turn, venue)}
                  >
                    {added ? 'Added ✓' : !target ? 'Stop removed' : adding === cardKey ? 'Adding…' : 'Suggest'}
                  </button>
                </article>
              );
            })}
          </section>
        );
      })}
    </aside>
  );
}
