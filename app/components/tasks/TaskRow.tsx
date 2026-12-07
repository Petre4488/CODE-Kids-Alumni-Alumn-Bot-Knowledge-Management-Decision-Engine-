'use client';

import { postPmp } from '../../lib/pmp-client';
import { DEPARTMENTS, Person, PRIORITY_META, Project, TaskItem } from '../../lib/pmp-types';

interface TaskRowProps {
  task: TaskItem;
  subtasks: TaskItem[];
  project: Project | null | undefined;
  assignee: Person | null | undefined;
  todayIso: string;
  tomorrowIso: string;
  isSelected: boolean;
  onSelectedChange: (selected: boolean) => void;
  onOpenTaskModal: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
}

export function TaskRow({
  task: t,
  subtasks: subs,
  project: proj,
  assignee,
  todayIso,
  tomorrowIso,
  isSelected,
  onSelectedChange,
  onOpenTaskModal,
  onRefresh,
}: TaskRowProps) {
  const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
  const prio = PRIORITY_META[t.priority || 'medium'];
  const isOverdue = Boolean(
    todayIso && t.status !== 'done' && t.deadline && t.deadline < todayIso
  );

  async function toggleDone(task: TaskItem) {
    await postPmp('toggle_task_done', { id: task.id, done: task.status !== 'done' });
    await onRefresh();
  }

  async function quickPatchTask(taskId: string, patch: Record<string, unknown>) {
    await postPmp('update_task', { id: taskId, ...patch });
    await onRefresh();
  }

  async function promoteToProject(taskId: string) {
    await postPmp('promote_task_to_project', { id: taskId });
    await onRefresh();
  }

  return (
    <div
      className={`group flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs transition ${
        isSelected ? 'bg-emerald-500/[0.07]' : 'hover:bg-white/[0.025]'
      }`}
    >
      {/* Left: Batch Select + Done Checkbox + Title */}
      <div className="flex min-w-[240px] flex-1 items-center gap-2.5">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => onSelectedChange(e.target.checked)}
          title="Selectează pentru acțiuni în masă"
          className={`h-3.5 w-3.5 cursor-pointer rounded accent-sky-500 transition ${
            isSelected ? 'opacity-100' : 'opacity-25 group-hover:opacity-100'
          }`}
        />

        <button
          type="button"
          onClick={() => toggleDone(t)}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
            t.status === 'done'
              ? 'border-emerald-500 bg-emerald-500 text-[10px] text-zinc-950'
              : 'border-zinc-600 hover:border-emerald-400'
          }`}
        >
          {t.status === 'done' ? '✓' : ''}
        </button>

        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${prio.dot}`}
          title={`Prioritate: ${prio.label}`}
        />

        <button
          type="button"
          onClick={() => onOpenTaskModal(t)}
          className={`truncate text-left font-medium transition ${
            t.status === 'done'
              ? 'text-zinc-500 line-through'
              : 'text-zinc-100 group-hover:text-white'
          }`}
        >
          {t.type === 'milestone' ? '🟡 ' : ''}
          {t.title}
        </button>

        {subs.length > 0 && (
          <span className="shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            ↳ {subs.filter((s) => s.status === 'done').length}/{subs.length}
          </span>
        )}
      </div>

      {/* Right: Hover Triage + Metadata Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Quick Triage Actions on Hover */}
        {t.status !== 'done' && (
          <div className="hidden items-center gap-1 opacity-0 transition group-hover:opacity-100 sm:flex">
            {todayIso && t.deadline !== todayIso && (
              <button
                type="button"
                onClick={() =>
                  quickPatchTask(t.id, {
                    start_date: todayIso,
                    deadline: todayIso,
                  })
                }
                className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-white/[0.14]"
              >
                Azi
              </button>
            )}
            {tomorrowIso && t.deadline !== tomorrowIso && (
              <button
                type="button"
                onClick={() =>
                  quickPatchTask(t.id, {
                    start_date: tomorrowIso,
                    deadline: tomorrowIso,
                  })
                }
                className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-white/[0.14]"
              >
                Mâine
              </button>
            )}
            {!t.project_id && (
              <button
                type="button"
                onClick={() => promoteToProject(t.id)}
                title="Transformă într-un proiect complet"
                className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-500/25"
              >
                🚀 Proiect
              </button>
            )}
          </div>
        )}

        {/* Vlad PM Flag Toggle */}
        <button
          type="button"
          onClick={() =>
            quickPatchTask(t.id, { needs_pm_sync: !t.needs_pm_sync })
          }
          title="Semnalează de discutat cu Vlad (PM)"
          className={`rounded-md px-1.5 py-0.5 text-[10px] transition ${
            t.needs_pm_sync
              ? 'bg-violet-500/20 font-medium text-violet-200'
              : 'text-zinc-600 opacity-0 hover:text-zinc-300 group-hover:opacity-100'
          }`}
        >
          💬 PM
        </button>

        {/* Project or Standalone Pill */}
        {proj ? (
          <span className="max-w-[140px] truncate rounded-md bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-400">
            {proj.is_core_team ? '✦ ' : ''}
            {proj.title}
          </span>
        ) : (
          <span className="rounded-md bg-white/[0.02] px-2 py-0.5 text-[10px] text-zinc-600">
            Ad-hoc
          </span>
        )}

        {/* Department Dot */}
        <span
          className="inline-flex items-center gap-1 text-[11px] text-zinc-400"
          title={dept.label}
        >
          <span className={`h-2 w-2 rounded-full ${dept.dotBg}`} />
        </span>

        {/* Assignee */}
        <span className="w-20 truncate text-right text-[11px] text-zinc-400">
          {assignee ? assignee.full_name.split(' ')[0] : '—'}
        </span>

        {/* Deadline */}
        <span
          className={`w-12 text-right font-mono text-[11px] ${
            isOverdue
              ? 'font-semibold text-rose-400'
              : t.deadline === todayIso
                ? 'font-semibold text-emerald-400'
                : 'text-zinc-500'
          }`}
        >
          {t.deadline ? t.deadline.slice(5) : ''}
        </span>
      </div>
    </div>
  );
}
