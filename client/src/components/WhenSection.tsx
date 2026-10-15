import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { OutingView } from '@shared/types';
import { api } from '../api';
import { outingKey } from '../keys';
import { defaultSlotRow, parseSlotRows, type SlotRow } from '../slotRows';
import { AvailabilityHeatmap } from './AvailabilityHeatmap';

interface Props {
  outing: OutingView;
  mySlotIds: string[];
  canVote: boolean;
  onToggle: (slotId: string) => void;
}

/** The whole trip's time options: one heatmap everyone answers once, plus "+ Add a time". */
export function WhenSection({ outing, mySlotIds, canVote, onToggle }: Props) {
  const queryClient = useQueryClient();
  const open = outing.status === 'OPEN';
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<SlotRow>(defaultSlotRow());

  const addSlot = useMutation({
    mutationFn: () => {
      const parsed = parseSlotRows([draft]);
      if (typeof parsed === 'string') throw new Error(parsed);
      return api.addSlot(outing.id, parsed[0]);
    },
    onSuccess: (view) => {
      queryClient.setQueryData(outingKey(outing.id), view);
      setAdding(false);
    },
  });

  return (
    <section className="card stack">
      <div className="section-head">
        <h2>When?</h2>
        <span className="muted small">{canVote ? 'Click the times that work for you' : open ? 'Enter your name to vote' : ''}</span>
      </div>
      <AvailabilityHeatmap
        slots={outing.slots}
        participants={outing.participants}
        mySlotIds={mySlotIds}
        leaderSlotId={open ? outing.slotLeader.slotId : null}
        finalSlotId={outing.finalSlotId}
        disabled={!canVote}
        onToggle={onToggle}
      />
      {open &&
        (adding ? (
          <div className="row slot-row">
            <input type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            <input type="time" required value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
            <span className="muted">to</span>
            <input type="time" required value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
            <button type="button" className="secondary" disabled={addSlot.isPending} onClick={() => addSlot.mutate()}>
              {addSlot.isPending ? 'Adding…' : 'Add time'}
            </button>
            <button type="button" className="ghost" onClick={() => setAdding(false)}>
              Cancel
            </button>
            {addSlot.error && <p className="error">{addSlot.error.message}</p>}
          </div>
        ) : (
          <button type="button" className="ghost add" onClick={() => setAdding(true)}>
            + Add a time
          </button>
        ))}
    </section>
  );
}
