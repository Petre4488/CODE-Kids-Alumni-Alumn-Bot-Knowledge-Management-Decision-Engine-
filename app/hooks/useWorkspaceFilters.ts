'use client';

import { useMemo, useState } from 'react';
import type { ScopeFilter } from '../components/workspace/types';
import type { DepartmentKey, Project, TaskItem } from '../lib/pmp-types';

interface WorkspaceFiltersInput {
  projects: Project[];
  tasks: TaskItem[];
  selectedDepartment: DepartmentKey | null;
  selectedProjectFromNav: string | null;
}

/** Filtrele din Proiecte și listele vizibile care rezultă din ele. */
export function useWorkspaceFilters({
  projects,
  tasks,
  selectedDepartment,
  selectedProjectFromNav,
}: WorkspaceFiltersInput) {
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [filterDept, setFilterDept] = useState<string>('');
  const [filterProject, setFilterProject] = useState<string>('');
  const [filterAssignee, setFilterAssignee] = useState<string>('');
  const [onlyMine, setOnlyMine] = useState<boolean>(false);

  const effectiveDept = selectedDepartment || filterDept;
  const effectiveProject = selectedProjectFromNav || filterProject;

  const activeFiltersCount = [
    !selectedDepartment && filterDept,
    !selectedProjectFromNav && filterProject,
    filterAssignee,
    onlyMine ? 'mine' : '',
  ].filter(Boolean).length;

  const visibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (scopeFilter === 'core_team' && !p.is_core_team) return false;
      if (scopeFilter === 'alumni' && p.is_core_team) return false;
      if (effectiveDept && p.department !== effectiveDept) return false;
      if (effectiveProject && p.id !== effectiveProject) return false;
      if (filterAssignee && p.owner_id !== filterAssignee) return false;
      return true;
    });
  }, [projects, scopeFilter, effectiveDept, effectiveProject, filterAssignee]);

  const coreTeamProjects = useMemo(
    () => visibleProjects.filter((p) => p.is_core_team),
    [visibleProjects]
  );
  const alumniProjects = useMemo(
    () => visibleProjects.filter((p) => !p.is_core_team),
    [visibleProjects]
  );

  const visibleProjectIdSet = useMemo(
    () => new Set(visibleProjects.map((p) => p.id)),
    [visibleProjects]
  );

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (effectiveDept && t.department !== effectiveDept) return false;
      if (effectiveProject && t.project_id !== effectiveProject) return false;
      if (filterAssignee && t.assignee_id !== filterAssignee) return false;
      if (onlyMine && !t.is_my_task) return false;

      if (scopeFilter !== 'all') {
        if (t.project_id) {
          if (!visibleProjectIdSet.has(t.project_id)) return false;
        } else {
          if (scopeFilter === 'core_team' && !t.is_my_task) return false;
          if (scopeFilter === 'alumni' && t.is_my_task) return false;
        }
      }
      return true;
    });
  }, [
    tasks,
    scopeFilter,
    visibleProjectIdSet,
    effectiveDept,
    effectiveProject,
    filterAssignee,
    onlyMine,
  ]);

  const standaloneTasks = useMemo(
    () => visibleTasks.filter((t) => !t.project_id && !t.parent_task_id),
    [visibleTasks]
  );

  return {
    scopeFilter,
    setScopeFilter,
    filterDept,
    setFilterDept,
    filterProject,
    setFilterProject,
    filterAssignee,
    setFilterAssignee,
    onlyMine,
    setOnlyMine,
    activeFiltersCount,
    visibleProjects,
    coreTeamProjects,
    alumniProjects,
    visibleTasks,
    standaloneTasks,
  };
}

export type WorkspaceFilters = ReturnType<typeof useWorkspaceFilters>;
