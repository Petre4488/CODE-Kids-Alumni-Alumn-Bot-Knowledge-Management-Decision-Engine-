'use client';

import type { ExportOptions } from '../../hooks/useExportOptions';
import type { WorkspaceFilters } from '../../hooks/useWorkspaceFilters';
import { exportGanttDocument } from '../../lib/gantt-export/export';
import type { GanttExportRange } from '../../lib/gantt-export/types';
import { DEPARTMENTS, DepartmentKey, Person } from '../../lib/pmp-types';

export interface ExportPopoverProps {
  options: ExportOptions;
  filters: WorkspaceFilters;
  personMap: Map<string, Person>;
  todayIso: string | null;
  selectedDepartment: DepartmentKey | null;
  onlyCoreTeamFromNav: boolean;
}

export function ExportPopover({
  options,
  filters,
  personMap,
  todayIso,
  selectedDepartment,
  onlyCoreTeamFromNav,
}: ExportPopoverProps) {
  const {
    exportOpen,
    setExportOpen,
    exportPopoverRef,
    exportTheme,
    setExportTheme,
    exportRange,
    setExportRange,
    exportIncludeTasks,
    setExportIncludeTasks,
  } = options;
  const { visibleProjects, visibleTasks, standaloneTasks } = filters;

  function handleExportGantt(format: 'pdf' | 'svg') {
    if (!todayIso) return;
    const titlePrefix = selectedDepartment
      ? `Timeline ${DEPARTMENTS[selectedDepartment].label}`
      : onlyCoreTeamFromNav
        ? 'Timeline Core Team'
        : 'Master Timeline · Proiecte CODE Kids Alumni';

    exportGanttDocument({
      title: titlePrefix,
      projects: visibleProjects,
      tasks: visibleTasks,
      standaloneTasks,
      personMap,
      todayIso,
      theme: exportTheme,
      range: exportRange,
      includeTasks: exportIncludeTasks,
      format,
    });
    setExportOpen(false);
  }

  return (
    <div ref={exportPopoverRef} className="relative">
      <button
        type="button"
        onClick={() => setExportOpen((o) => !o)}
        className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 font-medium text-zinc-300 transition hover:border-emerald-400/40 hover:text-emerald-300"
      >
        📄 Export PDF
      </button>

      {exportOpen && (
        <div className="absolute right-0 z-50 mt-2 w-72 space-y-3 rounded-2xl border border-white/[0.1] bg-[#171920] p-4 shadow-2xl">
          <div className="font-semibold text-zinc-100">Export Gantt Roadmap</div>

          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">
              Interval exportat
            </label>
            <select
              value={exportRange}
              onChange={(e) => setExportRange(e.target.value as GanttExportRange)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
            >
              <option value="auto">Auto (tot roadmap-ul + Prep)</option>
              <option value="6m">Următoarele 6 luni</option>
              <option value="12m">Următoarele 12 luni</option>
              <option value="18m">Următoarele 18 luni</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">
              Temă document
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setExportTheme('light')}
                className={`rounded py-1 font-medium ${
                  exportTheme === 'light'
                    ? 'bg-white text-zinc-900'
                    : 'text-zinc-400'
                }`}
              >
                ☀️ Print Alb
              </button>
              <button
                type="button"
                onClick={() => setExportTheme('dark')}
                className={`rounded py-1 font-medium ${
                  exportTheme === 'dark'
                    ? 'bg-white/[0.15] text-white'
                    : 'text-zinc-400'
                }`}
              >
                🌙 Dark
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
            <input
              type="checkbox"
              checked={exportIncludeTasks}
              onChange={(e) => setExportIncludeTasks(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Include și task-urile detaliate</span>
          </label>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleExportGantt('pdf')}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              🖨️ Export PDF
            </button>
            <button
              type="button"
              onClick={() => handleExportGantt('svg')}
              className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/[0.1]"
            >
              ⬇ Vector SVG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
