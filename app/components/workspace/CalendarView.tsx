'use client';

import type { InfiniteCalendar } from '../../hooks/useInfiniteCalendar';
import { CalendarDayData, CalendarMonth } from './CalendarMonth';

interface CalendarViewProps extends CalendarDayData {
  calendar: InfiniteCalendar;
}

export function CalendarView({ calendar, ...dayData }: CalendarViewProps) {
  const { outlookEvents } = dayData;
  const {
    infiniteCalendarMonths,
    calendarScrollRef,
    handleCalendarScroll,
    scrollCalendarToToday,
    loadMorePast,
    loadMoreFuture,
  } = calendar;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Bară rapidă Calendar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#13151A] px-5 py-2.5 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-medium text-zinc-200">
            Calendar Continuu ({infiniteCalendarMonths[0]?.year} –{' '}
            {infiniteCalendarMonths[infiniteCalendarMonths.length - 1]?.year})
          </span>
          {outlookEvents.length > 0 && (
            <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] text-indigo-300">
              {outlookEvents.length} evenimente Outlook
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={loadMorePast}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
          >
            ↑ +6 luni trecut
          </button>
          <button
            type="button"
            onClick={scrollCalendarToToday}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
          >
            Azi
          </button>
          <button
            type="button"
            onClick={loadMoreFuture}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
          >
            ↓ +6 luni viitor
          </button>
        </div>
      </div>

      <div
        ref={calendarScrollRef}
        onScroll={handleCalendarScroll}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4"
      >
        <div className="mx-auto max-w-6xl space-y-6">
          {infiniteCalendarMonths.map((monthBlock) => (
            <CalendarMonth key={monthBlock.key} monthBlock={monthBlock} {...dayData} />
          ))}

          <div className="py-4 text-center text-[11px] text-zinc-500">
            Derulează mai jos ca să încarci automat următoarele luni...
          </div>
        </div>
      </div>
    </div>
  );
}
