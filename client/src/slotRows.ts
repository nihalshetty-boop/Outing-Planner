import type { SlotInput } from '@shared/types';

/** One time option as typed into the form, in the viewer's local time. */
export interface SlotRow {
  date: string; // YYYY-MM-DD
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

export function dayAfter(date: string) {
  const d = new Date(`${date}T00:00`);
  d.setDate(d.getDate() + 1);
  return toDateInput(d);
}

export const defaultSlotRow = (): SlotRow => ({ date: nextFriday(), start: '19:00', end: '21:00' });

/** Converts form rows to ISO slots, or returns an error message for the first bad row. */
export function parseSlotRows(rows: SlotRow[]): SlotInput[] | string {
  const parsed = rows.map((s) => ({ startsAt: new Date(`${s.date}T${s.start}`), endsAt: new Date(`${s.date}T${s.end}`) }));
  if (parsed.some((s) => isNaN(+s.startsAt) || isNaN(+s.endsAt))) {
    return 'Every time option needs a date, start, and end.';
  }
  if (parsed.some((s) => s.endsAt <= s.startsAt)) {
    return 'Each time option must end after it starts.';
  }
  return parsed.map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() }));
}
