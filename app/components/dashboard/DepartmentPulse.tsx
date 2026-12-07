'use client';

import { useState } from 'react';
import { DEPARTMENTS, DepartmentKey, Person, Project, TaskItem } from '../../lib/pmp-types';
import { buildWeeklySummary } from '../../lib/summaries';
import { DASHBOARD_DEPARTMENTS } from './constants';

interface DepartmentPulseProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  onSelectDepartment?: (dept: DepartmentKey) => void;
}

export function DepartmentPulse({
  people,
  projects,
  tasks,
  onSelectDepartment,
}: DepartmentPulseProps) {
  const [copiedDept, setCopiedDept] = useState<string | null>(null);

  function copyWeeklySummary(deptKey: DepartmentKey) {
    navigator.clipboard.writeText(buildWeeklySummary(deptKey, { people, projects, tasks }));
    setCopiedDept(deptKey);
    setTimeout(() => setCopiedDept(null), 2000);
  }

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium text-zinc-400">Departamente</h2>
        <span className="text-[11px] text-zinc-600">
          Click pe departament pentru folder · Summary pentru WhatsApp
        </span>
      </div>

      <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-[#15171D]">
        {DASHBOARD_DEPARTMENTS.map((deptKey) => {
          const meta = DEPARTMENTS[deptKey];
          const coord = people.find(
            (p) =>
              p.department === deptKey &&
              (p.role === 'Coordonator' || (deptKey === 'Board' && p.role === 'Lider'))
          );
          const deptProjects = projects.filter(
            (p) => p.department === deptKey && p.status === 'active'
          );
          const openTasks = tasks.filter(
            (t) => t.department === deptKey && t.status !== 'done'
          );
          const avgProgress = deptProjects.length
            ? Math.round(
                deptProjects.reduce((acc, p) => acc + p.progress, 0) / deptProjects.length
              )
            : 0;

          return (
            <div
              key={deptKey}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition hover:bg-white/[0.02]"
            >
              <button
                type="button"
                onClick={() => onSelectDepartment?.(deptKey)}
                className="flex min-w-[200px] items-center gap-2.5 text-left"
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.dotBg}`} />
                <div>
                  <span className="font-medium text-zinc-100 hover:underline">
                    {meta.label}
                  </span>
                  <span className="ml-2 text-[11px] text-zinc-500">
                    {coord ? coord.full_name : 'Nealocat'}
                  </span>
                </div>
              </button>

              <div className="flex flex-1 items-center justify-end gap-4">
                <span className="hidden text-[11px] text-zinc-500 sm:inline">
                  {deptProjects.length} proiecte · {openTasks.length} task-uri
                </span>

                <div className="flex w-28 items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full ${meta.barBg} opacity-80`}
                      style={{ width: `${avgProgress}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[11px] text-zinc-400">
                    {avgProgress}%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => copyWeeklySummary(deptKey)}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-white/[0.15] hover:text-zinc-200"
                >
                  {copiedDept === deptKey ? '✓ Copiat' : 'Summary'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
