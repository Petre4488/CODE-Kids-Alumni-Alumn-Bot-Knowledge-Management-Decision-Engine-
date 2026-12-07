'use client';

import { useState } from 'react';
import { DEPARTMENTS, DepartmentKey, Person, Project, TaskItem } from '../../lib/pmp-types';
import { buildDepartmentSummary } from '../../lib/summaries';

interface HeaderTitleProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  selectedDepartment: DepartmentKey | null;
  onlyCoreTeamFromNav: boolean;
  activeNavProject: Project | null;
  onClearNavSelection?: () => void;
}

export function HeaderTitle({
  people,
  projects,
  tasks,
  selectedDepartment,
  onlyCoreTeamFromNav,
  activeNavProject,
  onClearNavSelection,
}: HeaderTitleProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);

  function copyDepartmentSummary(deptKey: DepartmentKey) {
    navigator.clipboard.writeText(buildDepartmentSummary(deptKey, { people, projects, tasks }));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

  const activeDeptMeta = selectedDepartment ? DEPARTMENTS[selectedDepartment] : null;
  const activeDeptCoord = selectedDepartment
    ? people.find(
        (p) =>
          p.department === selectedDepartment &&
          (p.role === 'Coordonator' ||
            (selectedDepartment === 'Board' && p.role === 'Lider'))
      )
    : null;

  return (
    <div className="flex items-center gap-2">
      {onlyCoreTeamFromNav && !activeDeptMeta ? (
        <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-300">
          <span>✦</span>
          <span>Core Team Projects</span>
        </span>
      ) : activeDeptMeta ? (
        <>
          <span className={`h-2.5 w-2.5 rounded-full ${activeDeptMeta.dotBg}`} />
          <span className="text-sm font-semibold text-zinc-100">
            {activeDeptMeta.label}
          </span>
          {activeNavProject && (
            <>
              <span className="text-zinc-600">/</span>
              <span className="text-sm font-medium text-zinc-300">
                {activeNavProject.title}
              </span>
            </>
          )}
          {activeDeptCoord && !activeNavProject && (
            <span className="hidden rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-400 md:inline">
              Coord: {activeDeptCoord.full_name}
            </span>
          )}
          <button
            type="button"
            onClick={() => copyDepartmentSummary(selectedDepartment!)}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
          >
            {copiedSummary ? '✓ Copiat' : '📋 Summary'}
          </button>
          {onClearNavSelection && (
            <button
              type="button"
              onClick={onClearNavSelection}
              className="rounded px-1.5 py-0.5 text-xs text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-300"
            >
              ✕
            </button>
          )}
        </>
      ) : (
        <span className="text-sm font-semibold text-zinc-100">Proiecte</span>
      )}
    </div>
  );
}
