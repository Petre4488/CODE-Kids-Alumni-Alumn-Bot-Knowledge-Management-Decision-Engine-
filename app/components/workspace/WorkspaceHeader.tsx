'use client';

import { useExportOptions } from '../../hooks/useExportOptions';
import type { Timeline } from '../../hooks/useInfiniteTimeline';
import type { WorkspaceFilters } from '../../hooks/useWorkspaceFilters';
import type { DepartmentKey, Person, Project, TaskItem } from '../../lib/pmp-types';
import { FiltersPopover } from './FiltersPopover';
import { GanttToolbar } from './GanttToolbar';
import { HeaderTitle } from './HeaderTitle';
import type { ScopeFilter, WorkspaceMode } from './types';

interface WorkspaceHeaderProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  personMap: Map<string, Person>;
  todayIso: string | null;
  selectedDepartment: DepartmentKey | null;
  selectedProjectFromNav: string | null;
  onlyCoreTeamFromNav: boolean;
  activeNavProject: Project | null;
  onClearNavSelection?: () => void;
  onRefresh: () => Promise<void>;
  viewMode: WorkspaceMode;
  setViewMode: (mode: WorkspaceMode) => void;
  filters: WorkspaceFilters;
  timeline: Timeline;
  showLoadHeatmap: boolean;
  setShowLoadHeatmap: React.Dispatch<React.SetStateAction<boolean>>;
  onToggleNewProject: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function WorkspaceHeader({
  people,
  projects,
  tasks,
  personMap,
  todayIso,
  selectedDepartment,
  selectedProjectFromNav,
  onlyCoreTeamFromNav,
  activeNavProject,
  onClearNavSelection,
  onRefresh,
  viewMode,
  setViewMode,
  filters,
  timeline,
  showLoadHeatmap,
  setShowLoadHeatmap,
  onToggleNewProject,
  isFullscreen,
  onToggleFullscreen,
}: WorkspaceHeaderProps) {
  const exportOptions = useExportOptions();
  const { scopeFilter, setScopeFilter } = filters;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <HeaderTitle
          people={people}
          projects={projects}
          tasks={tasks}
          selectedDepartment={selectedDepartment}
          onlyCoreTeamFromNav={onlyCoreTeamFromNav}
          activeNavProject={activeNavProject}
          onClearNavSelection={onClearNavSelection}
        />

        <div className="h-4 w-px bg-white/[0.08]" />

        <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.03] p-0.5 text-xs">
          {[
            { id: 'gantt', label: 'Timeline' },
            { id: 'kanban', label: 'Board' },
            { id: 'calendar', label: 'Calendar' },
            { id: 'database', label: 'Listă' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as WorkspaceMode)}
              className={`rounded-lg px-2.5 py-1 font-medium transition ${
                viewMode === tab.id
                  ? 'bg-white/[0.1] text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!onlyCoreTeamFromNav && !selectedProjectFromNav && (
          <div className="hidden items-center gap-0.5 rounded-xl bg-white/[0.03] p-0.5 text-[11px] lg:flex">
            {[
              { id: 'all', label: 'Toate' },
              { id: 'core_team', label: '✦ Core Team' },
              { id: 'alumni', label: '◎ Alumni' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScopeFilter(s.id as ScopeFilter)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  scopeFilter === s.id
                    ? s.id === 'core_team'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'bg-white/[0.1] text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right: Zoom, Navigation, Export PDF, Popover Filters & Actions */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {viewMode === 'gantt' && (
          <GanttToolbar
            timeline={timeline}
            showLoadHeatmap={showLoadHeatmap}
            setShowLoadHeatmap={setShowLoadHeatmap}
            options={exportOptions}
            filters={filters}
            projects={projects}
            tasks={tasks}
            personMap={personMap}
            todayIso={todayIso}
            selectedDepartment={selectedDepartment}
            onlyCoreTeamFromNav={onlyCoreTeamFromNav}
          />
        )}

        {/* Popover Filtre */}
        <FiltersPopover
          filters={filters}
          people={people}
          projects={projects}
          tasks={tasks}
          selectedDepartment={selectedDepartment}
          selectedProjectFromNav={selectedProjectFromNav}
          onRefresh={onRefresh}
        />

        <button
          type="button"
          onClick={onToggleNewProject}
          className="rounded-lg bg-zinc-100 px-3 py-1.5 font-medium text-zinc-900 transition hover:bg-white"
        >
          + Proiect
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-zinc-400 hover:text-zinc-100"
          title={isFullscreen ? 'Ieși din Fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? '✕' : '⛶'}
        </button>
      </div>
    </div>
  );
}
