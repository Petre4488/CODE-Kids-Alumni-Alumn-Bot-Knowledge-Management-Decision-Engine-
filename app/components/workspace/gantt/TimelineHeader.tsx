'use client';

import type { Timeline } from '../../../hooks/useInfiniteTimeline';
import type { TaskItem } from '../../../lib/pmp-types';
import { LEFT_COL_WIDTH } from '../constants';
import type { TimelineColumn } from '../types';

export interface ColumnLoad {
  col: TimelineColumn;
  tasks: TaskItem[];
  count: number;
  hours: number;
}

interface TimelineHeaderProps {
  timeline: Timeline;
  showLoadHeatmap: boolean;
  columnLoads: ColumnLoad[];
  setInspectedColKey: (key: string) => void;
}

export function TimelineHeader({
  timeline,
  showLoadHeatmap,
  columnLoads,
  setInspectedColKey,
}: TimelineHeaderProps) {
  const { trackWidthPx, timelineCols, colWidth } = timeline;

  return (
    <>
      {/* Sticky Header Zile / Săptămâni / Luni Continue */}
      <div className="sticky top-0 z-30 flex border-b border-white/[0.06] bg-[#13151A] text-[11px] text-zinc-500">
        <div
          style={{ width: `${LEFT_COL_WIDTH}px` }}
          className="sticky left-0 z-40 flex shrink-0 items-center justify-between border-r border-white/[0.06] bg-[#13151A] px-5 py-2.5 font-medium"
        >
          <span>Proiecte &amp; Livrabile</span>
          <span
            title="Barele hașurate (Prep) arată task-urile programate înainte de startul oficial al proiectului"
            className="rounded border border-dashed border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[9px] text-sky-300"
          >
            Prep Shadow
          </span>
        </div>
        <div className="flex shrink-0" style={{ width: `${trackWidthPx}px` }}>
          {timelineCols.map((col) => (
            <div
              key={col.key}
              style={{ width: `${colWidth}px` }}
              className={`relative shrink-0 border-r py-2 text-center font-mono text-[10px] ${
                col.isYearStart
                  ? 'border-l-2 border-l-indigo-400/60 border-r-white/[0.03] bg-indigo-500/[0.06]'
                  : 'border-r-white/[0.03]'
              } ${
                col.isCurrent
                  ? 'font-semibold text-emerald-400'
                  : col.isWeekend
                    ? 'bg-white/[0.015] text-zinc-600'
                    : ''
              }`}
            >
              <div>{col.label}</div>
              {col.subLabel && (
                <div
                  className={`text-[9px] ${
                    col.isYearStart ? 'font-bold text-indigo-300' : 'text-zinc-600'
                  }`}
                >
                  {col.subLabel}
                </div>
              )}
              {col.isCurrent && (
                <div className="mx-auto mt-0.5 h-1 w-1 rounded-full bg-emerald-400" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Load Heatmap */}
      {showLoadHeatmap && (
        <div className="flex border-b border-white/[0.06] bg-[#121419] text-[10px]">
          <div
            style={{ width: `${LEFT_COL_WIDTH}px` }}
            className="sticky left-0 z-20 shrink-0 border-r border-white/[0.06] bg-[#121419] px-5 py-1.5 text-zinc-400"
          >
            Capacitate (task-uri / interval)
          </div>
          <div className="flex shrink-0" style={{ width: `${trackWidthPx}px` }}>
            {columnLoads.map(({ col, count, hours }) => {
              const style =
                count === 0
                  ? 'text-zinc-700'
                  : hours >= 16 || count >= 5
                    ? 'bg-rose-500/20 text-rose-300 font-semibold'
                    : hours >= 8 || count >= 3
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-emerald-500/10 text-emerald-300';

              return (
                <button
                  key={`load-${col.key}`}
                  type="button"
                  style={{ width: `${colWidth}px` }}
                  onClick={() => setInspectedColKey(col.key)}
                  className={`shrink-0 border-r border-white/[0.03] py-1 text-center font-mono transition hover:brightness-125 ${style}`}
                >
                  {count > 0 ? `${count}` : '·'}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
