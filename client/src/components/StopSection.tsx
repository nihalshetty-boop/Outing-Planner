import type { OutingStatus, ParticipantDTO, StopDTO } from '@shared/types';
import { lineStyle } from '../lines';
import { VenueList } from './VenueList';

interface Props {
  outingId: string;
  status: OutingStatus;
  stop: StopDTO;
  position: number;
  participants: ParticipantDTO[];
  myVenueIds: string[];
  canVote: boolean;
  isFirst: boolean;
  isLast: boolean;
  onReorder: (direction: 'up' | 'down') => void;
  onToggleVenue: (venueId: string) => void;
  /** Present only when Gemini ideas are available. */
  onIdeas?: () => void;
}

/** One leg of the trip and its own venue vote. Its position is its place in the day. */
export function StopSection({
  outingId,
  status,
  stop,
  position,
  participants,
  myVenueIds,
  canVote,
  isFirst,
  isLast,
  onReorder,
  onToggleVenue,
  onIdeas,
}: Props) {
  const open = status === 'OPEN';
  return (
    <section className="card stack stop-card" style={lineStyle(position - 1)}>
      <span className="roundel" aria-hidden>
        {position}
      </span>
      <div className="section-head">
        <h2>
          {stop.name}
          {open && (
            <span className="reorder">
              <button type="button" className="ghost" aria-label={`Move ${stop.name} up`} disabled={isFirst} onClick={() => onReorder('up')}>
                ↑
              </button>
              <button type="button" className="ghost" aria-label={`Move ${stop.name} down`} disabled={isLast} onClick={() => onReorder('down')}>
                ↓
              </button>
            </span>
          )}
        </h2>
        {open && onIdeas && (
          <button type="button" className="ghost" onClick={onIdeas}>
            ✨ Ideas
          </button>
        )}
      </div>
      <VenueList
        outingId={outingId}
        stopId={stop.id}
        status={status}
        venues={stop.venues}
        participants={participants}
        leaderVenueId={open ? stop.leader.venueId : null}
        finalVenueId={stop.finalVenueId}
        myVenueIds={myVenueIds}
        canVote={canVote}
        onToggle={onToggleVenue}
      />
    </section>
  );
}
