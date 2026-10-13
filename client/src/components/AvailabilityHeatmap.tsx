import { useMemo } from 'react';
import type { ParticipantDTO, SlotDTO } from '@shared/types';
import { formatDay, formatTimeRange } from '../format';

interface Props {
  slots: SlotDTO[];
  participants: ParticipantDTO[];
  mySlotIds: string[];
  leaderSlotId: string | null;
  finalSlotId: string | null;
  disabled: boolean;
  onToggle: (slotId: string) => void;
}

const dayKey = (iso: string) => new Date(iso).toDateString();

/**
 * When2meet-style grid: columns are days, rows are time ranges.
 * Cell shade = share of participants available. Your own picks get an outline.
 */
export function AvailabilityHeatmap({ slots, participants, mySlotIds, leaderSlotId, finalSlotId, disabled, onToggle }: Props) {
  const { days, rows, cellMap } = useMemo(() => {
    const days = [...new Map(slots.map((s) => [dayKey(s.startsAt), s.startsAt])).entries()]
      .sort((a, b) => +new Date(a[1]) - +new Date(b[1]))
      .map(([key, iso]) => ({ key, label: formatDay(iso) }));

    const minutes = (iso: string) => new Date(iso).getHours() * 60 + new Date(iso).getMinutes();
    const rows = [...new Map(slots.map((s) => [formatTimeRange(s), minutes(s.startsAt)])).entries()]
      .sort((a, b) => a[1] - b[1])
      .map(([label]) => label);

    const cellMap = new Map(slots.map((s) => [`${dayKey(s.startsAt)}|${formatTimeRange(s)}`, s]));
    return { days, rows, cellMap };
  }, [slots]);

  const total = participants.length;
  const mine = new Set(mySlotIds);

  return (
    <div className="heatmap-wrap">
      <table className="heatmap">
        <thead>
          <tr>
            <th />
            {days.map((d) => (
              <th key={d.key}>{d.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row}>
              <th scope="row">{row}</th>
              {days.map((d) => {
                const slot = cellMap.get(`${d.key}|${row}`);
                if (!slot) return <td key={d.key} className="empty" />;

                const free = participants.filter((p) => p.slotIds.includes(slot.id)).map((p) => p.name);
                const share = total ? free.length / total : 0;
                const classes = [
                  'cell',
                  mine.has(slot.id) && 'mine',
                  slot.id === leaderSlotId && 'leader',
                  slot.id === finalSlotId && 'final',
                ].filter(Boolean);

                return (
                  <td key={d.key}>
                    <button
                      type="button"
                      className={classes.join(' ')}
                      style={{ '--share': `${Math.round(share * 100)}%` } as React.CSSProperties}
                      disabled={disabled}
                      aria-pressed={mine.has(slot.id)}
                      title={free.length ? `Free: ${free.join(', ')}` : 'Nobody yet'}
                      onClick={() => onToggle(slot.id)}
                    >
                      <span className="count">
                        {free.length}/{total}
                      </span>
                      {mine.has(slot.id) && <span className="tick">✓ you</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="legend">
        <span className="swatch" style={{ '--share': '0%' } as React.CSSProperties} /> nobody
        <span className="swatch" style={{ '--share': '50%' } as React.CSSProperties} /> some
        <span className="swatch" style={{ '--share': '100%' } as React.CSSProperties} /> everyone
        <span className="swatch mine-swatch" /> your pick
      </div>
    </div>
  );
}
