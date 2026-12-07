'use client';

import type { InfiniteCalendar } from '../../hooks/useInfiniteCalendar';
import type { OutlookCalendarEvent } from '../../lib/outlook-graph';
import { DEPARTMENTS, Project, TaskItem } from '../../lib/pmp-types';
import { MONTHS_FULL } from './constants';

export interface CalendarDayData {
  todayIso: string | null;
  visibleTasks: TaskItem[];
  visibleProjects: Project[];
  outlookEvents: OutlookCalendarEvent[];
  openProjectDrawer: (project: Project) => void;
  onOpenTaskModal: (task: TaskItem) => void;
}

interface CalendarMonthProps extends CalendarDayData {
  monthBlock: InfiniteCalendar['infiniteCalendarMonths'][number];
}

export function CalendarMonth({
  monthBlock,
  todayIso,
  visibleTasks,
  visibleProjects,
  outlookEvents,
  openProjectDrawer,
  onOpenTaskModal,
}: CalendarMonthProps) {
  const isCurrentMonth = monthBlock.offset === 0;
  const isJan = monthBlock.month === 0;

  return (
    <section
      data-month-offset={monthBlock.offset}
      className="space-y-2"
    >
      <div
        className={`sticky top-0 z-10 flex items-center justify-between rounded-xl border px-4 py-2 backdrop-blur-md ${
          isCurrentMonth
            ? 'border-emerald-500/30 bg-[#121a18]/90 text-emerald-300'
            : isJan
              ? 'border-indigo-400/30 bg-[#151726]/90 text-indigo-200'
              : 'border-white/[0.06] bg-[#14161D]/90 text-zinc-200'
        }`}
      >
        <h3 className="text-sm font-semibold">
          {MONTHS_FULL[monthBlock.month]} {monthBlock.year}
        </h3>
        <div className="flex items-center gap-2 text-[11px]">
          {isCurrentMonth && (
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              Luna curentă
            </span>
          )}
          {isJan && !isCurrentMonth && (
            <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
              An nou · {monthBlock.year}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#13151A]">
        {['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'].map(
          (d) => (
            <div
              key={`${monthBlock.key}-${d}`}
              className="border-b border-r border-white/[0.05] py-1.5 text-center text-[10px] font-medium text-zinc-500"
            >
              {d}
            </div>
          )
        )}

        {monthBlock.cells.map((iso, idx) => {
          if (!iso) {
            return (
              <div
                key={`empty-${monthBlock.key}-${idx}`}
                className="min-h-[96px] border-b border-r border-white/[0.04] bg-black/20"
              />
            );
          }

          const dayTasks = visibleTasks.filter((t) => {
            const s = t.start_date || t.deadline;
            const e = t.deadline || s;
            return Boolean(s && e && iso >= s && iso <= e);
          });

          const dayProjectsStartOrEnd = visibleProjects.filter(
            (p) => p.start_date === iso || p.deadline === iso
          );

          const dayOutlook = outlookEvents.filter((ev) => {
            if (ev.isAppSyncedTask) return false;
            const s = ev.start.slice(0, 10);
            const e = ev.end ? ev.end.slice(0, 10) : s;
            return Boolean(s && iso >= s && iso <= e);
          });

          const isToday = iso === todayIso;

          return (
            <div
              key={iso}
              className={`min-h-[96px] border-b border-r border-white/[0.04] p-1.5 text-xs ${
                isToday
                  ? 'bg-emerald-500/[0.08] ring-1 ring-inset ring-emerald-500/35'
                  : ''
              }`}
            >
              <div
                className={`mb-1 flex items-center justify-between font-mono text-[11px] ${
                  isToday ? 'font-bold text-emerald-400' : 'text-zinc-500'
                }`}
              >
                <span>{Number(iso.slice(8, 10))}</span>
                {isToday && (
                  <span className="text-[9px] uppercase text-emerald-400">Azi</span>
                )}
              </div>

              <div className="space-y-1">
                {dayProjectsStartOrEnd.slice(0, 2).map((p) => (
                  <button
                    key={`p-${p.id}-${iso}`}
                    type="button"
                    onClick={() => openProjectDrawer(p)}
                    className="block w-full truncate rounded-md border border-amber-400/25 bg-amber-500/15 px-1.5 py-0.5 text-left text-[10px] font-medium text-amber-200 hover:bg-amber-500/25"
                  >
                    {p.start_date === iso ? '▶ ' : '🏁 '}
                    {p.title}
                  </button>
                ))}

                {dayOutlook.slice(0, 2).map((ev) => (
                  <a
                    key={ev.id}
                    href={ev.onlineMeetingUrl || ev.webLink || '#'}
                    target={ev.onlineMeetingUrl || ev.webLink ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    className="block truncate rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-200 hover:bg-indigo-500/25"
                  >
                    {!ev.isAllDay ? `${ev.start.slice(11, 16)} ` : ''}
                    {ev.subject}
                  </a>
                ))}

                {dayTasks.slice(0, 3).map((t) => {
                  const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenTaskModal(t)}
                      className="flex w-full items-center gap-1.5 truncate rounded-md bg-white/[0.05] px-1.5 py-0.5 text-left text-[10px] text-zinc-200 hover:bg-white/[0.1]"
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${dept.dotBg}`}
                      />
                      <span className="truncate">{t.title}</span>
                    </button>
                  );
                })}

                {dayTasks.length > 3 && (
                  <div className="px-1 text-[9px] text-zinc-500">
                    +{dayTasks.length - 3} alte task-uri
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
