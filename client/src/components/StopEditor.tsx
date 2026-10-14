import type { VenueInput } from '@shared/types';
import { formatPrice } from '../format';
import { VenueForm } from './VenueForm';

export interface SlotRow {
  date: string; // YYYY-MM-DD, local
  start: string; // HH:MM
  end: string;
}

export interface StopDraft {
  name: string;
  slots: SlotRow[];
  venues: VenueInput[];
}

function toDateInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function nextFriday() {
  const d = new Date();
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7));
  return toDateInput(d);
}

function dayAfter(date: string) {
  const d = new Date(`${date}T00:00`);
  d.setDate(d.getDate() + 1);
  return toDateInput(d);
}

export const emptyStopDraft = (): StopDraft => ({
  name: '',
  slots: [{ date: nextFriday(), start: '19:00', end: '21:00' }],
  venues: [],
});

/** Validates one stop's draft slots, returning parsed dates or an error message. */
export function parseStopSlots(stop: StopDraft): { startsAt: Date; endsAt: Date }[] | string {
  const parsed = stop.slots.map((s) => ({
    startsAt: new Date(`${s.date}T${s.start}`),
    endsAt: new Date(`${s.date}T${s.end}`),
  }));
  if (parsed.some((s) => isNaN(+s.startsAt) || isNaN(+s.endsAt))) {
    return `"${stop.name || 'Untitled stop'}" needs a date, start, and end for every time option.`;
  }
  if (parsed.some((s) => s.endsAt <= s.startsAt)) {
    return `Every time option for "${stop.name || 'Untitled stop'}" must end after it starts.`;
  }
  return parsed;
}

interface Props {
  stop: StopDraft;
  onChange: (stop: StopDraft) => void;
}

/** One stop's own time options + venue options, reused for both creating an outing and adding a stop later. */
export function StopEditor({ stop, onChange }: Props) {
  const { slots, venues } = stop;

  const updateSlot = (i: number, patch: Partial<SlotRow>) =>
    onChange({ ...stop, slots: slots.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const addSlot = () => {
    const last = slots[slots.length - 1];
    onChange({
      ...stop,
      slots: [...slots, last ? { ...last, date: dayAfter(last.date) } : { date: nextFriday(), start: '19:00', end: '21:00' }],
    });
  };

  const removeSlot = (i: number) => onChange({ ...stop, slots: slots.filter((_, j) => j !== i) });
  const addVenue = (v: VenueInput) => onChange({ ...stop, venues: [...venues, v] });
  const removeVenue = (i: number) => onChange({ ...stop, venues: venues.filter((_, j) => j !== i) });

  return (
    <div className="stack">
      <div>
        <h3>Time options</h3>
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
                onClick={() => removeSlot(i)}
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
    </div>
  );
}
