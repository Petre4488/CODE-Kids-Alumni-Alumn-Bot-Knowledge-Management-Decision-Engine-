// Pornește selecția exportului de la ce se vede acum pe ecran (filtrele din Proiecte).

import type { ExportOptions } from '../../../hooks/useExportOptions';
import { ALL_DEPARTMENTS } from '../../../hooks/useExportOptions';
import type { WorkspaceFilters } from '../../../hooks/useWorkspaceFilters';
import { addDays } from '../../../lib/date-utils';
import type { DepartmentKey, Project } from '../../../lib/pmp-types';

export function syncExportWithScreen({
  options,
  filters,
  projects,
  selectedDepartment,
  todayIso,
}: {
  options: ExportOptions;
  filters: WorkspaceFilters;
  projects: Project[];
  selectedDepartment: DepartmentKey | null;
  todayIso: string;
}) {
  const visible = new Set(filters.visibleProjects.map((p) => p.id));
  const dept = (selectedDepartment || filters.filterDept) as DepartmentKey | '';

  options.setDepartments(dept ? [dept] : ALL_DEPARTMENTS);
  options.setExcludedProjectIds(projects.filter((p) => !visible.has(p.id)).map((p) => p.id));
  if (!options.rangeFrom || !options.rangeTo) {
    options.setRangeFrom(todayIso);
    options.setRangeTo(addDays(todayIso, 364));
  }
  options.setInitialized(true);
}
