import { useEffect, useRef, useState } from 'react';
import type { PlaceDetails, PlaceSuggestion } from '@shared/types';
import { api, ApiError } from '../api';

// Checked once per page load. If the check itself fails, show the search box anyway.
let availability: Promise<boolean> | undefined;
const placesAvailable = () =>
  (availability ??= api.placesStatus().then(
    (s) => s.enabled,
    () => true,
  ));

interface Props {
  onPick: (place: PlaceDetails) => void;
}

/**
 * Debounced Google Places search (via our API proxy).
 * If the server has no API key (501) it hides itself and the manual fields take over.
 */
export function PlacesAutocomplete({ onPick }: Props) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  // Text we put in the box ourselves after a pick; searching for it would just reopen the list.
  const pickedText = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    placesAvailable().then((ok) => active && setUnavailable(!ok));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (pickedText.current === query) return;
    pickedText.current = null;
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let stale = false;
    const timer = setTimeout(async () => {
      try {
        const results = await api.placesAutocomplete(q);
        if (!stale) {
          setSuggestions(results);
          setError(null);
        }
      } catch (e) {
        if (stale) return;
        if (e instanceof ApiError && e.status === 501) setUnavailable(true);
        else setError('Place search failed. Enter details manually.');
      }
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function pick(s: PlaceSuggestion) {
    setSuggestions([]);
    pickedText.current = s.mainText;
    setQuery(s.mainText);
    setLoadingDetails(true);
    try {
      onPick(await api.placeDetails(s.placeId));
    } catch {
      setError('Could not load place details.');
    } finally {
      setLoadingDetails(false);
    }
  }

  if (unavailable) {
    return <p className="hint">Place search isn't configured (no Google API key). Enter the details below.</p>;
  }

  return (
    <div className="autocomplete">
      <input
        type="search"
        placeholder="Search Google Places… (e.g. ramen near San Jose)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {suggestions.length > 0 && (
        <ul className="suggestions" role="listbox">
          {suggestions.map((s) => (
            <li key={s.placeId}>
              <button type="button" onClick={() => pick(s)}>
                <strong>{s.mainText}</strong>
                <span>{s.secondaryText}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {loadingDetails && <p className="hint">Loading place details…</p>}
      {error && <p className="hint error">{error}</p>}
    </div>
  );
}
