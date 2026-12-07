'use client';

import type { Timeline } from '../../../hooks/useInfiniteTimeline';

/** Grid-ul vertical al unui rând: coloane, separator de an și linia „Azi”. */
export function TrackGrid({ rowKey, timeline }: { rowKey: string; timeline: Timeline }) {
  const { trackWidthPx, timelineCols, colWidth, todayLinePx } = timeline;

  return (
    <>
      <div
        className="pointer-events-none absolute inset-0 flex"
        style={{ width: `${trackWidthPx}px` }}
      >
        {timelineCols.map((col) => (
          <div
            key={`bg-${rowKey}-${col.key}`}
            style={{ width: `${colWidth}px` }}
            className={`shrink-0 border-r ${
              col.isYearStart
                ? 'border-l-2 border-l-indigo-400/40 border-r-white/[0.025]'
                : 'border-r-white/[0.025]'
            } ${col.isWeekend ? 'bg-white/[0.015]' : ''}`}
          />
        ))}
      </div>

      {todayLinePx !== null && (
        <div
          style={{ left: `${todayLinePx}px` }}
          className="pointer-events-none absolute inset-y-0 z-10 w-px bg-emerald-400/60"
        />
      )}
    </>
  );
}
