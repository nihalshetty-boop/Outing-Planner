import type { SlotDTO } from '@shared/types';

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
export const formatTimeRange = (s: SlotDTO) =>
  `${timeFmt.format(new Date(s.startsAt))} – ${timeFmt.format(new Date(s.endsAt))}`;
export const formatSlot = (s: SlotDTO) => `${formatDay(s.startsAt)}, ${formatTimeRange(s)}`;

export const formatPrice = (level: number | null) => (level === null ? null : level === 0 ? 'Free' : '$'.repeat(level));
