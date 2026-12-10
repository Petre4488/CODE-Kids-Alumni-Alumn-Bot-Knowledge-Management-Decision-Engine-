'use client';

import type { ExportOptions } from '../../hooks/useExportOptions';
import type { WorkspaceFilters } from '../../hooks/useWorkspaceFilters';
import type { DepartmentKey, Person, Project, TaskItem } from '../../lib/pmp-types';
import { GanttExportDialog } from './export/GanttExportDialog';
import { syncExportWithScreen } from './export/sync-with-screen';

export interface ExportPopoverProps {
  options: ExportOptions;
  filters: WorkspaceFilters;
  projects: Project[];
  tasks: TaskItem[];
  personMap: Map<string, Person>;
  todayIso: string | null;
  selectedDepartment: DepartmentKey | null;
  onlyCoreTeamFromNav: boolean;
}

export function ExportPopover(props: ExportPopoverProps) {
  const { options, filters, projects, selectedDepartment, todayIso } = props;

  function openDialog() {
    if (!options.initialized && todayIso) {
      syncExportWithScreen({ options, filters, projects, selectedDepartment, todayIso });
    }
    options.setExportOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 font-medium text-zinc-300 transition hover:border-emerald-400/40 hover:text-emerald-300"
      >
        📄 Export PDF
      </button>
      {options.exportOpen && todayIso && <GanttExportDialog {...props} todayIso={todayIso} />}
    </>
  );
}
