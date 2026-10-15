import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { IdeasDrawer, useIdeasAvailable } from '../components/IdeasDrawer';
import { emptyStopDraft, StopEditor, type StopDraft } from '../components/StopEditor';
import { lineStyle } from '../lines';
import { dayAfter, defaultSlotRow, parseSlotRows, type SlotRow } from '../slotRows';
import { storage } from '../storage';

export function CreateOuting() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [slots, setSlots] = useState<SlotRow[]>([defaultSlotRow()]);
  const [stops, setStops] = useState<StopDraft[]>(() => [{ ...emptyStopDraft(), name: 'Bookstore' }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [ideasStopId, setIdeasStopId] = useState<string | null>(null);
  const ideasEnabled = useIdeasAvailable();

  const create = useMutation({
    mutationFn: api.createOuting,
    onSuccess: ({ outing, hostToken }) => {
      storage.setHostToken(outing.id, hostToken);
      navigate(`/o/${outing.id}`);
    },
  });

  const updateSlot = (i: number, patch: Partial<SlotRow>) => setSlots(slots.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const addSlot = () => {
    const last = slots[slots.length - 1];
    setSlots([...slots, last ? { ...last, date: dayAfter(last.date) } : defaultSlotRow()]);
  };

  const updateStop = (i: number, stop: StopDraft) => setStops(stops.map((s, j) => (j === i ? stop : s)));
  const addStop = () => setStops([...stops, emptyStopDraft()]);
  const removeStop = (i: number) => setStops(stops.filter((_, j) => j !== i));

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = parseSlotRows(slots);
    if (typeof parsed === 'string') return setFormError(parsed);
    if (stops.some((s) => !s.name.trim())) return setFormError('Every stop needs a name.');

    create.mutate({
      title,
      description,
      slots: parsed,
      stops: stops.map((s) => ({ name: s.name.trim(), venues: s.venues })),
    });
  }

  return (
    <div className="stack">
      <section className="hero">
        <div className="stack-sm">
          <h1>Plan an outing</h1>
          <p className="muted">
            Propose a few times, then build the trip out of stops &mdash; bookstore, then ramen, then the park. Friends say
            when they're free and vote on a place for each stop, no sign-up, and you lock in the plan.
          </p>
        </div>
        <svg className="hero-route" viewBox="0 0 220 120" aria-hidden>
          <path d="M20 90 H80" stroke="var(--line-1)" />
          <path d="M80 90 L120 50" stroke="var(--line-2)" />
          <path d="M120 50 H200" stroke="var(--line-3)" />
          <circle cx="20" cy="90" r="9" />
          <circle cx="80" cy="90" r="9" />
          <circle cx="120" cy="50" r="9" />
          <circle cx="200" cy="50" r="9" />
        </svg>
      </section>

      <form id="create" className="card stack" onSubmit={submit}>
        <label>
          Title
          <input required maxLength={100} placeholder="Bookstore + ramen + park" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>
            Details <span className="muted">(optional)</span>
          </span>
          <textarea
            maxLength={500}
            rows={2}
            placeholder="A lazy afternoon out"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div>
          <h2>When could this happen?</h2>
          <p className="hint when-hint">One list for the whole trip. The stops happen in order within the time you lock in.</p>
          <div className="stack-sm">
            {slots.map((s, i) => (
              <div className="row slot-row" key={i}>
                <input type="date" required value={s.date} onChange={(e) => updateSlot(i, { date: e.target.value })} />
                <input type="time" required value={s.start} onChange={(e) => updateSlot(i, { start: e.target.value })} />
                <span className="muted">to</span>
                <input type="time" required value={s.end} onChange={(e) => updateSlot(i, { end: e.target.value })} />
                <button
                  type="button"
                  className="ghost"
                  aria-label="Remove time option"
                  disabled={slots.length === 1}
                  onClick={() => setSlots(slots.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="ghost add add-time" onClick={addSlot}>
            + Add time
          </button>
        </div>
      </form>

      <div className="route">
        {stops.map((stop, i) => (
          <section className="card stack stop-card" key={stop.id} style={lineStyle(i)}>
            <span className="roundel" aria-hidden>
              {i + 1}
            </span>
            <div className="section-head stop-head">
              <label className="stop-name">
                Stop {i + 1}
                <input
                  required
                  maxLength={80}
                  placeholder="e.g. Bookstore"
                  value={stop.name}
                  onChange={(e) => updateStop(i, { ...stop, name: e.target.value })}
                />
              </label>
              <div className="row">
                {ideasEnabled && (
                  <button
                    type="button"
                    className="ghost"
                    disabled={!stop.name.trim()}
                    title={stop.name.trim() ? undefined : 'Name the stop first'}
                    onClick={() => setIdeasStopId(stop.id)}
                  >
                    ✨ Ideas
                  </button>
                )}
                <button type="button" className="ghost" aria-label="Remove stop" disabled={stops.length === 1} onClick={() => removeStop(i)}>
                  ✕
                </button>
              </div>
            </div>
            <StopEditor stop={stop} onChange={(next) => updateStop(i, next)} />
          </section>
        ))}
        <button type="button" className="ghost add add-station" onClick={addStop}>
          + Add another stop
        </button>
      </div>

      {(formError || create.error) && <p className="error">{formError ?? create.error?.message}</p>}
      <button type="submit" form="create" className="primary big" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create outing & get link'}
      </button>

      {ideasEnabled && (
        <IdeasDrawer
          stops={stops.map((s) => ({ key: s.id, name: s.name.trim(), venues: s.venues }))}
          activeKey={ideasStopId}
          onClose={() => setIdeasStopId(null)}
          onSuggest={async (stopId, venue) => {
            // No outing yet, so a suggestion just joins that draft's venue list.
            setStops((prev) => prev.map((s) => (s.id === stopId ? { ...s, venues: [...s.venues, venue] } : s)));
          }}
        />
      )}
    </div>
  );
}
