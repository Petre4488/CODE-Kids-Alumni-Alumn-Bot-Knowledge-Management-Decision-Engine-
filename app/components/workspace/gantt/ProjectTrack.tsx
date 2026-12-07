'use client';

import { getInitials } from '../../../lib/people-utils';
import { DEPARTMENTS, Project, TaskItem } from '../../../lib/pmp-types';
import type { ProjectBars } from '../timeline-math';
import { TrackGrid } from './TrackGrid';
import type { GanttContext } from './types';

interface ProjectTrackProps {
  gantt: GanttContext;
  project: Project;
  bars: ProjectBars;
  milestones: TaskItem[];
}

/** Zona din dreapta a rândului de proiect: bara, umbrele și milestone-urile. */
export function ProjectTrack({ gantt, project: proj, bars, milestones }: ProjectTrackProps) {
  const { timeline, personMap, openProjectDrawer } = gantt;
  const { trackWidthPx, dateToPx } = timeline;
  const {
    earliestTaskStart,
    latestTaskEnd,
    prepTaskCount,
    effProjStart,
    effProjEnd,
    projSpan,
    prepShadow,
    overrunShadow,
  } = bars;
  const meta = DEPARTMENTS[proj.department] || DEPARTMENTS.Board;
  const owner = proj.owner_id ? personMap.get(proj.owner_id) : null;

  return (
    <div
      onClick={() => openProjectDrawer(proj)}
      style={{ width: `${trackWidthPx}px` }}
      className="relative h-12 shrink-0 cursor-pointer"
    >
      <TrackGrid rowKey={`proj-${proj.id}`} timeline={timeline} />

      {/* PREP RUNWAY SHADOW BAR (Pregătiri înainte de startul oficial) */}
      {prepShadow && (
        <div
          style={{
            left: `${prepShadow.leftPx}px`,
            width: `${prepShadow.widthPx}px`,
            backgroundImage:
              'repeating-linear-gradient(-45deg, rgba(148,163,184,0.12) 0px, rgba(148,163,184,0.12) 4px, transparent 4px, transparent 8px)',
          }}
          title={`Prep Runway (${prepTaskCount} task-uri): ${earliestTaskStart} → ${proj.start_date}`}
          className="absolute top-3 flex h-6 items-center overflow-hidden rounded-l-lg border border-r-0 border-dashed border-sky-400/45 px-2"
        >
          {prepShadow.widthPx >= 48 && (
            <span className="truncate font-mono text-[9px] font-semibold uppercase tracking-wider text-sky-300/80">
              Prep
            </span>
          )}
        </div>
      )}

      {/* BARA PRINCIPALĂ SOLIDĂ A PROIECTULUI */}
      {projSpan && (
        <>
          <div
            style={{
              left: `${projSpan.leftPx}px`,
              width: `${projSpan.widthPx}px`,
            }}
            title={`${proj.title} (${effProjStart || '?'} → ${effProjEnd || '?'}) · ${proj.progress}%`}
            className={`absolute top-2.5 h-7 overflow-hidden border backdrop-blur-sm transition-all group-hover:brightness-110 ${
              prepShadow ? 'rounded-r-lg' : 'rounded-lg'
            } ${
              proj.is_core_team
                ? 'border-amber-400/45 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.08)]'
                : 'border-white/[0.14] bg-white/[0.07]'
            }`}
          >
            <div
              className={`h-full transition-all ${
                proj.is_core_team ? 'bg-amber-400/35' : `${meta.barBg} opacity-45`
              }`}
              style={{ width: `${proj.progress}%` }}
            />
            {projSpan.widthPx >= 130 && (
              <div className="absolute inset-0 flex items-center justify-between gap-2 px-2.5 text-[11px]">
                <span className="truncate font-medium text-white">
                  {proj.is_core_team ? '✦ ' : ''}
                  {proj.title}
                </span>
                {owner && (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black/40 font-mono text-[9px] font-bold text-zinc-200">
                    {getInitials(owner.full_name)}
                  </span>
                )}
              </div>
            )}
          </div>

          {projSpan.widthPx < 130 && (
            <span
              style={{
                left: `${
                  (overrunShadow
                    ? overrunShadow.leftPx + overrunShadow.widthPx
                    : projSpan.rightPx) + 8
                }px`,
              }}
              className="pointer-events-none absolute top-3.5 whitespace-nowrap text-[11px] font-medium text-zinc-200"
            >
              {proj.is_core_team ? '✦ ' : ''}
              {proj.title}
            </span>
          )}
        </>
      )}

      {/* OVERRUN SHADOW (Task-uri care trec peste deadline-ul proiectului) */}
      {overrunShadow && (
        <div
          style={{
            left: `${overrunShadow.leftPx}px`,
            width: `${overrunShadow.widthPx}px`,
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(244,63,94,0.2) 0px, rgba(244,63,94,0.2) 4px, transparent 4px, transparent 8px)',
          }}
          title={`Depășire deadline proiect: task-uri până pe ${latestTaskEnd}`}
          className="absolute top-3 h-6 rounded-r-lg border border-l-0 border-dashed border-rose-400/55"
        />
      )}

      {/* MILESTONES */}
      {milestones.map((ms) => {
        if (!ms.deadline) return null;
        const mx = dateToPx(ms.deadline, 'start');
        return (
          <div
            key={ms.id}
            style={{ left: `${mx}px` }}
            title={`Milestone: ${ms.title} (${ms.deadline})`}
            className={`absolute top-1.5 z-20 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border border-[#101115] shadow ${
              ms.is_milestone_approved ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        );
      })}
    </div>
  );
}
