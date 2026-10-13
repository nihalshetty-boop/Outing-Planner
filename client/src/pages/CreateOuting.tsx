import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { VenueInput } from '@shared/types';
import { api } from '../api';
import { VenueForm } from '../components/VenueForm';
import { formatPrice } from '../format';
import { storage } from '../storage';

interface SlotRow {
  date: string; // YYYY-MM-DD, local
  start: string; // HH:MM
  end: string;
}

function toDateInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nextFriday() {
  const d = new Date();
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return toDateInput(d);
}

function dayAfter(date: string) {
  const d = new Date(`${date}T00:00`);
  d.setDate(d.getDate() + 1);
  return toDateInput(d);
}

export function CreateOuting() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [slots, setSlots] = useState<SlotRow[]>([{ date: nextFriday(), start: '19:00', end: '21:00' }]);
  const [venues, setVenues] = useState<VenueInput[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: api.createOuting,
    onSuccess: ({ outing, hostToken }) => {
      storage.setHostToken(outing.id, hostToken);
      navigate(`/o/${outing.id}`);
    },
  });

  const updateSlot = (i: number, patch: Partial<SlotRow>) =>
    setSlots(slots.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const addSlot = () => {
    const last = slots[slots.length - 1];
    setSlots([...slots, last ? { ...last, date: dayAfter(last.date) } : { date: nextFriday(), start: '19:00', end: '21:00' }]);
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = slots.map((s) => ({
      startsAt: new Date(`${s.date}T${s.start}`),
      endsAt: new Date(`${s.date}T${s.end}`),
    }));
    if (parsed.some((s) => isNaN(+s.startsAt) || isNaN(+s.endsAt))) {
      return setFormError('Every time slot needs a date, start, and end.');
    }
    if (parsed.some((s) => s.endsAt <= s.startsAt)) {
      return setFormError('Each slot must end after it starts.');
    }
    create.mutate({
      title,
      description,
      slots: parsed.map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() })),
      venues,
    });
  }

  return (
    <div className="stack">
      <section className="card hero">
        <h1>Plan an outing</h1>
        <p className="muted">
          Propose a few times and places. Friends vote on both with a link, no sign-up, and you lock in the winner.
        </p>
      </section>

      <form id="create" className="card stack" onSubmit={submit}>
        <label>
          Title
          <input required maxLength={100} placeholder="Ramen + board games" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>
            Details <span className="muted">(optional)</span>
          </span>
          <textarea
            maxLength={500}
            rows={2}
            placeholder="Dinner first, then games at someone's place"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div>
          <h2>Time options</h2>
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
                  aria-label="Remove slot"
                  disabled={slots.length === 1}
                  onClick={() => setSlots(slots.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="ghost" onClick={addSlot}>
            + Add time
          </button>
        </div>
      </form>

      <section className="card stack">
        <h2>Venue / activity options</h2>
        {venues.length > 0 && (
          <ul className="chip-list">
            {venues.map((v, i) => (
              <li key={i} className="chip">
                <span>
                  <strong>{v.name}</strong>
                  {v.address && <span className="muted"> · {v.address}</span>}
                  {v.priceLevel !== null && <span className="muted"> · {formatPrice(v.priceLevel)}</span>}
                </span>
                <button type="button" className="ghost" aria-label={`Remove ${v.name}`} onClick={() => setVenues(venues.filter((_, j) => j !== i))}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <VenueForm submitLabel="+ Add venue" onSubmit={(v) => setVenues([...venues, v])} />
        <p className="hint">You can skip this. Guests can suggest venues later.</p>
      </section>

      {(formError || create.error) && <p className="error">{formError ?? create.error?.message}</p>}
      <button type="submit" form="create" className="primary big" disabled={create.isPending}>
        {create.isPending ? 'Creating…' : 'Create outing & get link'}
      </button>
    </div>
  );
}
