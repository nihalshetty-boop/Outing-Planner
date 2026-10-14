import type { VenueInput } from '@shared/types';
import { formatPrice } from '../format';
import { VenueForm } from './VenueForm';

export interface StopDraft {
  name: string;
  venues: VenueInput[];
}

export const emptyStopDraft = (): StopDraft => ({ name: '', venues: [] });

interface Props {
  stop: StopDraft;
  onChange: (stop: StopDraft) => void;
}

/** One stop's venue options, reused for both creating an outing and adding a stop later. */
export function StopEditor({ stop, onChange }: Props) {
  const { venues } = stop;
  const addVenue = (v: VenueInput) => onChange({ ...stop, venues: [...venues, v] });
  const removeVenue = (i: number) => onChange({ ...stop, venues: venues.filter((_, j) => j !== i) });

  return (
    <div>
      <h3>Venue / activity options</h3>
      {venues.length > 0 && (
        <ul className="chip-list">
          {venues.map((v, i) => (
            <li key={i} className="chip">
              <span>
                <strong>{v.name}</strong>
                {v.address && <span className="muted"> · {v.address}</span>}
                {v.priceLevel !== null && <span className="muted"> · {formatPrice(v.priceLevel)}</span>}
              </span>
              <button type="button" className="ghost" aria-label={`Remove ${v.name}`} onClick={() => removeVenue(i)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <VenueForm submitLabel="+ Add venue" onSubmit={addVenue} />
      <p className="hint">You can skip this. Guests can suggest venues later.</p>
    </div>
  );
}
