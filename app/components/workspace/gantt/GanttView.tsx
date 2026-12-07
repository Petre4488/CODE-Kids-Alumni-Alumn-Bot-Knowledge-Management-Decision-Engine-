'use client';

import { useMemo } from 'react';
import type { WorkspaceFilters } from '../../../hooks/useWorkspaceFilters';
import { LEFT_COL_WIDTH } from '../constants';
import { AdhocSection } from './AdhocSection';
import { ProjectRows } from './ProjectRows';
import { TimelineHeader } from './TimelineHeader';
import type { GanttContext } from './types';

interface GanttViewProps {
  gantt: GanttContext;
  filters: WorkspaceFilters;
  selectedProjectFromNav: string | null;
  showLoadHeatmap: boolean;
  inspectedColKey: string | null;
  setInspectedColKey: (key: string | null) => void;
  standaloneExpanded: boolean;
  setStandaloneExpanded: React.Dispatch<React.SetStateAction<boolean>>;
}

export function GanttView({
  gantt,
  filters,
  selectedProjectFromNav,
  showLoadHeatmap,
  inspectedColKey,
  setInspectedColKey,
  standaloneExpanded,
  setStandaloneExpanded,
}: GanttViewProps) {
  const { scopeFilter, visibleTasks, coreTeamProjects, alumniProjects, standaloneTasks } = filters;
  const { timeline } = gantt;
  const { timelineCols, trackWidthPx, timelineScrollRef, handleTimelineScroll } = timeline;

  const columnLoads = useMemo(() => {
    return timelineCols.map((col) => {
      const overlapping = visibleTasks.filter((t) => {
        if (t.status === 'done') return false;
        const s = t.start_date || t.deadline;
        const e = t.deadline || s;
        if (!s || !e) return false;
        return s <= col.endIso && e >= col.startIso;
      });
      const totalHours = overlapping.reduce(
        (acc, t) => acc + Number(t.estimated_hours || 2),
        0
      );
      return {
        col,
        tasks: overlapping,
        count: overlapping.length,
        hours: totalHours,
      };
    });
  }, [timelineCols, visibleTasks]);

  const inspectedLoad = inspectedColKey
    ? columnLoads.find((c) => c.col.key === inspectedColKey) || null
    : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {inspectedLoad && showLoadHeatmap && (
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-sky-500/10 px-5 py-2 text-xs">
          <span className="text-sky-200">
            Load {inspectedLoad.col.label}:{' '}
            <strong>{inspectedLoad.count} task-uri active</strong> ({inspectedLoad.hours}h
            estimate)
          </span>
          <button
            type="button"
            onClick={() => setInspectedColKey(null)}
            className="text-zinc-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <div
        ref={timelineScrollRef}
        onScroll={handleTimelineScroll}
        className="min-h-0 flex-1 overflow-auto"
      >
        <div style={{ width: `${LEFT_COL_WIDTH + trackWidthPx}px` }}>
          <TimelineHeader
            timeline={timeline}
            showLoadHeatmap={showLoadHeatmap}
            columnLoads={columnLoads}
            setInspectedColKey={setInspectedColKey}
          />

          {/* SWIMLANE 1: CORE TEAM */}
          {coreTeamProjects.length > 0 && (
            <div>
              {scopeFilter === 'all' && !selectedProjectFromNav && (
                <div className="border-b border-amber-500/15 bg-amber-500/[0.05] text-[11px]">
                  <div className="sticky left-0 z-20 flex w-fit items-center gap-3 px-5 py-1.5">
                    <span className="font-medium text-amber-300">
                      ✦ Core Team · Proiecte coordonate direct ({coreTeamProjects.length})
                    </span>
                  </div>
                </div>
              )}
              {coreTeamProjects.map((proj) => (
                <ProjectRows key={proj.id} gantt={gantt} project={proj} />
              ))}
            </div>
          )}

          {/* SWIMLANE 2: PROIECTE DEPARTAMENTE ALUMNI */}
          {alumniProjects.length > 0 && (
            <div>
              {scopeFilter === 'all' &&
                !selectedProjectFromNav &&
                coreTeamProjects.length > 0 && (
                  <div className="border-y border-white/[0.06] bg-white/[0.02] text-[11px]">
                    <div className="sticky left-0 z-20 flex w-fit items-center gap-3 px-5 py-1.5">
                      <span className="font-medium text-zinc-300">
                        ◎ Proiecte Departamente Alumni ({alumniProjects.length})
                      </span>
                    </div>
                  </div>
                )}
              {alumniProjects.map((proj) => (
                <ProjectRows key={proj.id} gantt={gantt} project={proj} />
              ))}
            </div>
          )}

          {/* SWIMLANE 3: TASK-URI AD-HOC / FĂRĂ PROIECT */}
          {!selectedProjectFromNav && (
            <AdhocSection
              gantt={gantt}
              standaloneTasks={standaloneTasks}
              standaloneExpanded={standaloneExpanded}
              setStandaloneExpanded={setStandaloneExpanded}
            />
          )}
        </div>
      </div>
    </div>
  );
}
