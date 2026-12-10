'use client';

// Ce intră în export: departamente, proiecte și task-uri.

import { ALL_DEPARTMENTS, type ExportOptions } from '../../../hooks/useExportOptions';
import type { GanttTaskScope } from '../../../lib/gantt-export/types';
import { DEPARTMENTS, type DepartmentKey, type Project } from '../../../lib/pmp-types';

const TASK_SCOPES: { id: GanttTaskScope; label: string }[] = [
  { id: 'none', label: 'Fără task-uri' },
  { id: 'all', label: 'Toate' },
  { id: 'open', label: 'Doar nefinalizate' },
];

export function ExportScopeSection({
  options,
  projects,
  onSyncWithScreen,
}: {
  options: ExportOptions;
  projects: Project[];
  onSyncWithScreen: () => void;
}) {
  const {
    departments,
    setDepartments,
    excludedProjectIds,
    setExcludedProjectIds,
    taskScope,
    setTaskScope,
    includeStandalone,
    setIncludeStandalone,
  } = options;

  const listed = projects.filter((p) => departments.includes(p.department));
  const excluded = new Set(excludedProjectIds);

  function toggleDepartment(key: DepartmentKey) {
    setDepartments(departments.includes(key) ? departments.filter((d) => d !== key) : [...departments, key]);
  }

  function toggleProject(id: string) {
    setExcludedProjectIds(excluded.has(id) ? excludedProjectIds.filter((x) => x !== id) : [...excludedProjectIds, id]);
  }

  function setListed(include: boolean) {
    const ids = new Set(listed.map((p) => p.id));
    const rest = excludedProjectIds.filter((id) => !ids.has(id));
    setExcludedProjectIds(include ? rest : [...rest, ...ids]);
  }

  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Departamente</h3>
          <button type="button" onClick={onSyncWithScreen} className="text-[11px] text-sky-300 hover:underline">
            Ca pe ecran
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_DEPARTMENTS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleDepartment(key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                departments.includes(key)
                  ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                  : 'bg-white/[0.04] text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {DEPARTMENTS[key].label}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Proiecte ({listed.filter((p) => !excluded.has(p.id)).length}/{listed.length})
          </h3>
          <div className="flex gap-2 text-[11px] text-sky-300">
            <button type="button" onClick={() => setListed(true)} className="hover:underline">
              Toate
            </button>
            <button type="button" onClick={() => setListed(false)} className="hover:underline">
              Niciunul
            </button>
          </div>
        </div>
        <div className="max-h-48 space-y-0.5 overflow-y-auto rounded-lg border border-white/[0.06] bg-[#0F1014] p-1.5">
          {listed.length === 0 && <p className="p-2 text-[11px] text-zinc-500">Niciun proiect în departamentele alese.</p>}
          {listed.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-zinc-300 hover:bg-white/[0.04]">
              <input type="checkbox" checked={!excluded.has(p.id)} onChange={() => toggleProject(p.id)} className="accent-emerald-500" />
              <span className="truncate">
                {p.is_core_team ? '✦ ' : ''}
                {p.title}
              </span>
              <span className="ml-auto shrink-0 text-[10px] text-zinc-500">{DEPARTMENTS[p.department]?.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Task-uri</h3>
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
          {TASK_SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setTaskScope(s.id)}
              className={`rounded py-1 font-medium ${taskScope === s.id ? 'bg-white/[0.15] text-white' : 'text-zinc-400'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <label className={`flex items-center gap-2 text-xs ${taskScope === 'none' ? 'text-zinc-600' : 'text-zinc-300'}`}>
          <input
            type="checkbox"
            checked={includeStandalone}
            disabled={taskScope === 'none'}
            onChange={(e) => setIncludeStandalone(e.target.checked)}
            className="accent-emerald-500"
          />
          <span>Include și task-urile ad-hoc, fără proiect</span>
        </label>
      </section>
    </div>
  );
}
