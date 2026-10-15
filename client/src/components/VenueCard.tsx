import type { VenueDTO } from '@shared/types';
import { formatPrice } from '../format';

interface Props {
  venue: VenueDTO;
  voters: string[];
  voted: boolean;
  leading: boolean;
  isFinal: boolean;
  disabled: boolean;
  onToggle: () => void;
}

export function VenueCard({ venue, voters, voted, leading, isFinal, disabled, onToggle }: Props) {
  const price = formatPrice(venue.priceLevel);
  return (
    <article className={`venue-card${isFinal ? ' final' : ''}`}>
      {venue.photoUrl ? (
        <img src={venue.photoUrl} alt="" loading="lazy" />
      ) : (
        <div className="photo-placeholder" aria-hidden>
          {venue.name.slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className="venue-body">
        <h3>
          {venue.url ? (
            <a href={venue.url} target="_blank" rel="noreferrer">
              {venue.name}
            </a>
          ) : (
            venue.name
          )}
          {isFinal ? <span className="badge final">Chosen</span> : leading && <span className="badge">Leading</span>}
        </h3>
        {venue.address && <p className="muted small">{venue.address}</p>}
        <p className="small mono">
          {venue.rating !== null && <span>★ {venue.rating.toFixed(1)}</span>}
          {venue.rating !== null && price && ' · '}
          {price && <span>{price}</span>}
        </p>
        <p className="muted small">{voters.length ? voters.join(', ') : 'No votes yet'}</p>
      </div>
      <button
        type="button"
        className={`vote${voted ? ' on' : ''}`}
        aria-pressed={voted}
        disabled={disabled}
        onClick={onToggle}
        title={voted ? 'Remove your vote' : 'Upvote'}
      >
        ▲<span>{voters.length}</span>
      </button>
    </article>
  );
}
