'use client';

import type { ProjectDrawerState } from '../../../hooks/useProjectDrawer';
import { DEPARTMENTS, DepartmentKey, Person, Project, TaskItem } from '../../../lib/pmp-types';
import { AlumniSearchPicker } from '../../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../../controls/CalendarRangePicker';

interface ProjectDetailsFormProps {
  drawer: ProjectDrawerState;
  project: Project;
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  personMap: Map<string, Person>;
  busy: boolean;
  onRefresh: () => Promise<void>;
}

/** Titlu, descriere, responsabil, perioadă, status, dependință și progresul calculat. */
export function ProjectDetailsForm({
  drawer,
  project: selectedProject,
  people,
  projects,
  tasks,
  personMap,
  busy,
  onRefresh,
}: ProjectDetailsFormProps) {
  const {
    drawerTitle,
    setDrawerTitle,
    drawerDesc,
    setDrawerDesc,
    drawerDept,
    setDrawerDept,
    drawerOwnerId,
    setDrawerOwnerId,
    drawerStatus,
    setDrawerStatus,
    drawerBlockedByProjectId,
    setDrawerBlockedByProjectId,
    drawerStart,
    setDrawerStart,
    drawerDeadline,
    setDrawerDeadline,
    drawerDetailsDirty,
    setDrawerDetailsDirty,
    handleSaveProjectDrawer,
  } = drawer;

  return (
    <>
      <div className="space-y-2.5">
        <input
          type="text"
          value={drawerTitle}
          onChange={(e) => {
            setDrawerTitle(e.target.value);
            setDrawerDetailsDirty(true);
          }}
          className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] px-3.5 py-2 text-base font-semibold text-zinc-100 focus:border-white/[0.2] focus:outline-none"
        />

        <textarea
          rows={3}
          value={drawerDesc}
          onChange={(e) => {
            setDrawerDesc(e.target.value);
            setDrawerDetailsDirty(true);
          }}
          placeholder="Descrierea proiectului, obiective, link folder Drive / Notion..."
          className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] p-3 leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
        />
      </div>

      <div className="grid gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] text-zinc-500">
            Responsabil Proiect
          </label>
          <AlumniSearchPicker
            people={people}
            tasks={tasks}
            value={drawerOwnerId}
            onChange={(id) => {
              setDrawerOwnerId(id);
              setDrawerDetailsDirty(true);
            }}
            onPersonCreated={onRefresh}
          />
          {drawerOwnerId && personMap.get(drawerOwnerId) && (
            <p className="mt-1 text-[10px] text-zinc-400">
              Dept. responsabil:{' '}
              <span className="font-medium text-zinc-200">
                {DEPARTMENTS[personMap.get(drawerOwnerId)!.department]?.label}
              </span>{' '}
              ({personMap.get(drawerOwnerId)!.role})
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-zinc-500">
            Departament Proiect
          </label>
          <select
            value={drawerDept}
            onChange={(e) => {
              setDrawerDept(e.target.value as DepartmentKey);
              setDrawerDetailsDirty(true);
            }}
            className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
          >
            {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
              <option key={k} value={k}>
                {DEPARTMENTS[k].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-zinc-500">
            Perioadă oficială (Start → Deadline)
          </label>
          <CalendarRangePicker
            startDate={drawerStart}
            endDate={drawerDeadline}
            onChange={(s, e) => {
              setDrawerStart(s);
              setDrawerDeadline(e);
              setDrawerDetailsDirty(true);
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-zinc-500">Status</label>
          <select
            value={drawerStatus}
            onChange={(e) => {
              setDrawerStatus(e.target.value as Project['status']);
              setDrawerDetailsDirty(true);
            }}
            className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
          >
            <option value="active">Activ</option>
            <option value="planned">Planificat</option>
            <option value="on_hold">În așteptare</option>
            <option value="completed">Finalizat</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] text-zinc-500">
            Dependință (Depinde de alt proiect)
          </label>
          <select
            value={drawerBlockedByProjectId || ''}
            onChange={(e) => {
              setDrawerBlockedByProjectId(e.target.value || null);
              setDrawerDetailsDirty(true);
            }}
            className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
          >
            <option value="">Fără dependință</option>
            {projects
              .filter((p) => p.id !== selectedProject.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.progress}%)
                </option>
              ))}
          </select>
        </div>

        {drawerDetailsDirty && (
          <div className="flex justify-end sm:col-span-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveProjectDrawer}
              className="rounded-lg bg-zinc-100 px-3.5 py-1.5 font-medium text-zinc-900 hover:bg-white"
            >
              {busy ? 'Salvez...' : 'Salvează detaliile proiectului'}
            </button>
          </div>
        )}
      </div>

      {(() => {
        const projItems = tasks.filter(
          (t) => t.project_id === selectedProject.id && !t.parent_task_id
        );
        const doneCount = projItems.filter(
          (t) =>
            t.status === 'done' ||
            (t.type === 'milestone' && t.is_milestone_approved)
        ).length;
        const totalHours = projItems.reduce(
          (acc, t) => acc + Number(t.estimated_hours || 0),
          0
        );

        return (
          <div className="space-y-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Progres automat: {doneCount}/{projItems.length} livrabile · {totalHours}h
                estimate
              </span>
              <span className="font-mono font-semibold text-emerald-400">
                {selectedProject.progress}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${selectedProject.progress}%` }}
              />
            </div>
          </div>
        );
      })()}
    </>
  );
}
