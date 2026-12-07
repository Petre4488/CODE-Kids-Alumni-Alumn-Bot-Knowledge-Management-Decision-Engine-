'use client';

import type { Timeline } from '../../hooks/useInfiniteTimeline';
import { ExportPopover, ExportPopoverProps } from './ExportPopover';
import type { ZoomScale } from './types';

interface GanttToolbarProps extends ExportPopoverProps {
  timeline: Timeline;
  showLoadHeatmap: boolean;
  setShowLoadHeatmap: React.Dispatch<React.SetStateAction<boolean>>;
}

export function GanttToolbar({
  timeline,
  showLoadHeatmap,
  setShowLoadHeatmap,
  ...exportProps
}: GanttToolbarProps) {
  const { zoomScale, handleZoomChange, scrollTimelineBy, scrollTimelineToToday } = timeline;

  return (
    <>
      <select
        value={zoomScale}
        onChange={(e) => handleZoomChange(e.target.value as ZoomScale)}
        className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-zinc-200 focus:outline-none"
      >
        <option value="day">Zi pe zi</option>
        <option value="week">Săptămâni</option>
        <option value="month">Luni (săpt.)</option>
        <option value="year">Ani continuu</option>
      </select>

      <div className="flex items-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
        <button
          type="button"
          onClick={() => scrollTimelineBy(-480)}
          className="px-2 py-1.5 text-zinc-400 hover:text-white"
          title="Derulează spre trecut"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={scrollTimelineToToday}
          className="border-x border-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:text-white"
        >
          Azi
        </button>
        <button
          type="button"
          onClick={() => scrollTimelineBy(480)}
          className="px-2 py-1.5 text-zinc-400 hover:text-white"
          title="Derulează spre viitor"
        >
          ›
        </button>
      </div>

      <button
        type="button"
        onClick={() => setShowLoadHeatmap((l) => !l)}
        className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
          showLoadHeatmap
            ? 'border-sky-400/40 bg-sky-500/15 text-sky-300'
            : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
        }`}
      >
        ⚡ Load
      </button>

      {/* EXPORT GANTT PDF / SVG POPOVER */}
      <ExportPopover {...exportProps} />
    </>
  );
}
