import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { emptyStopDraft, parseStopSlots, StopEditor, type StopDraft } from '../components/StopEditor';
import { storage } from '../storage';

export function CreateOuting() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [stops, setStops] = useState<StopDraft[]>([{ ...emptyStopDraft(), name: 'Bookstore' }]);
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: api.createOuting,
    onSuccess: ({ outing, hostToken }) => {
      storage.setHostToken(outing.id, hostToken);
      navigate(`/o/${outing.id}`);
    },
  });

  const updateStop = (i: number, stop: StopDraft) => setStops(stops.map((s, j) => (j === i ? stop : s)));
  const addStop = () => setStops([...stops, emptyStopDraft()]);
  const removeStop = (i: number) => setStops(stops.filter((_, j) => j !== i));

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (stops.some((s) => !s.name.trim())) {
      return setFormError('Every stop needs a name.');
    }

    const parsedSlots: { startsAt: Date; endsAt: Date }[][] = [];
    for (const stop of stops) {
      const parsed = parseStopSlots(stop);
      if (typeof parsed === 'string') return setFormError(parsed);
      parsedSlots.push(parsed);
    }

    create.mutate({
      title,
      description,
      stops: stops.map((stop, i) => ({
        name: stop.name.trim(),
        slots: parsedSlots[i].map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() })),
        venues: stop.venues,
      })),
    });
  }

  return (
    <div className="stack">
      <section className="card hero">
        <h1>Plan an outing</h1>
        <p className="muted">
          Build a trip out of stops &mdash; bookstore, then ramen, then the park. Each stop gets its own times and
          venues. Friends vote on all of it with a link, no sign-up, and you lock in the winner at every stop.
        </p>
      </section>

      <form id="create" className="card stack" onSubmit={submit}>
        <label>
          Title
          <input
            required
            maxLength={100}
            placeholder="Bookstore + ramen + park"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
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
      </form>

      <div className="stack">
        {stops.map((stop, i) => (
          <section className="card stack" key={i}>
            <div className="section-head">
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
              <button type="button" className="ghost" aria-label="Remove stop" disabled={stops.length === 1} onClick={() => removeStop(i)}>
                ✕
              </button>
            </div>
            <StopEditor stop={stop} onChange={(next) => updateStop(i, next)} />
          </section>
        ))}
        <button type="button" className="ghost" onClick={addStop}>
          + Add another stop
        </button>
      </div>

      {(formError || create.error) && <p className="error">{formError ?? create.error?.message}</p>}
      <button type="submit" form="create" className="primary big" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create outing & get link'}
      </button>
    </div>
  );
}

