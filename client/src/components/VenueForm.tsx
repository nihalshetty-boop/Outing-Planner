import { useState, type FormEvent } from 'react';
import type { VenueInput } from '@shared/types';
import { PlacesAutocomplete } from './PlacesAutocomplete';

const empty: VenueInput = {
  name: '',
  address: null,
  placeId: null,
  photoUrl: null,
  rating: null,
  priceLevel: null,
  url: null,
};

interface Props {
  submitLabel: string;
  onSubmit: (venue: VenueInput) => void | Promise<void>;
  onCancel?: () => void;
  busy?: boolean;
}

export function VenueForm({ submitLabel, onSubmit, onCancel, busy }: Props) {
  const [venue, setVenue] = useState<VenueInput>(empty);
  const [formKey, setFormKey] = useState(0); // remount the search box after submit

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!venue.name.trim()) return;
    try {
      await onSubmit({ ...venue, name: venue.name.trim() });
    } catch {
      return; // keep the input so the user can retry; the caller shows the error
    }
    setVenue(empty);
    setFormKey((k) => k + 1);
  }

  return (
    <form className="venue-form" onSubmit={submit}>
      <PlacesAutocomplete key={formKey} onPick={(place) => setVenue(place)} />
      <div className="row">
        <input
          required
          placeholder="Venue or activity name"
          value={venue.name}
          onChange={(e) => setVenue({ ...venue, name: e.target.value })}
        />
        <input
          placeholder="Address (optional)"
          value={venue.address ?? ''}
          onChange={(e) => setVenue({ ...venue, address: e.target.value || null })}
        />
        <input
          type="url"
          placeholder="Link (optional)"
          value={venue.url ?? ''}
          onChange={(e) => setVenue({ ...venue, url: e.target.value || null })}
        />
      </div>
      {venue.placeId && (
        <p className="hint">
          From Google Places{venue.rating !== null && ` · ★ ${venue.rating}`}
          {venue.photoUrl && ' · photo attached'}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="secondary" disabled={busy || !venue.name.trim()}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
