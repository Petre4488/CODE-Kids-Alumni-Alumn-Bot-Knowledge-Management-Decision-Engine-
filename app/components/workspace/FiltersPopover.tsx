'use client';

import { useEffect, useRef, useState } from 'react';
import type { WorkspaceFilters } from '../../hooks/useWorkspaceFilters';
import { DEPARTMENTS, DepartmentKey, Person, Project, TaskItem } from '../../lib/pmp-types';
import { AlumniSearchPicker } from '../controls/AlumniSearchPicker';
import type { ScopeFilter } from './types';

interface FiltersPopoverProps {
  filters: WorkspaceFilters;
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  selectedDepartment: DepartmentKey | null;
  selectedProjectFromNav: string | null;
  onRefresh: () => Promise<void>;
}

export function FiltersPopover({
  filters,
  people,
  projects,
  tasks,
  selectedDepartment,
  selectedProjectFromNav,
  onRefresh,
}: FiltersPopoverProps) {
  const {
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
  } = filters;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (
        filterPopoverRef.current &&
        !filterPopoverRef.current.contains(e.target as Node)
      ) {
        setFiltersOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  return (
    <div ref={filterPopoverRef} className="relative">
      <button
        type="button"
        onClick={() => setFiltersOpen((o) => !o)}
        className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
          activeFiltersCount > 0
            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
            : 'border-white/[0.07] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06]'
        }`}
      >
        Filtre{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''} ▾
      </button>

      {filtersOpen && (
        <div className="absolute right-0 z-50 mt-2 w-72 space-y-3 rounded-2xl border border-white/[0.1] bg-[#171920] p-4 shadow-2xl">
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Tip Proiect</label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
              {[
                { id: 'all', label: 'Toate' },
                { id: 'core_team', label: '✦ Core' },
                { id: 'alumni', label: 'Alumni' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScopeFilter(s.id as ScopeFilter)}
                  className={`rounded py-1 font-medium ${
                    scopeFilter === s.id
                      ? 'bg-white/[0.12] text-white'
                      : 'text-zinc-500'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {!selectedDepartment && (
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">
                Departament
              </label>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
              >
                <option value="">Toate departamentele</option>
                {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                  <option key={k} value={k}>
                    {DEPARTMENTS[k].label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!selectedProjectFromNav && (
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Proiect</label>
              <select
                value={filterProject}
                onChange={(e) => setFilterProject(e.target.value)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
              >
                <option value="">Toate proiectele</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Responsabil</label>
            <AlumniSearchPicker
              people={people}
              tasks={tasks}
              value={filterAssignee || null}
              onChange={(id) => setFilterAssignee(id || '')}
              onPersonCreated={onRefresh}
              placeholder="Caută responsabil..."
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 pt-1 text-zinc-300">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Doar task-urile mele</span>
          </label>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilterDept('');
                setFilterProject('');
                setFilterAssignee('');
                setOnlyMine(false);
              }}
              className="w-full rounded-lg border border-white/[0.07] py-1 text-[11px] text-zinc-400 hover:text-white"
            >
              Resetează filtrele
            </button>
          )}
        </div>
      )}
    </div>
  );
}
