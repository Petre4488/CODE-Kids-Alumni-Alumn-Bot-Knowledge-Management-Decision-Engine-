'use client';

import { useState } from 'react';
import { Person, Project, TaskItem } from '../lib/pmp-types';
import { SubtaskList } from './task-detail/SubtaskList';
import { TaskDraft, TaskPropertiesPanel, taskToDraft } from './task-detail/TaskPropertiesPanel';

interface TaskDetailModalProps {
  task: TaskItem;
  allTasks: TaskItem[];
  projects: Project[];
  people: Person[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSelectTask: (nextTask: TaskItem) => void;
}

export function TaskDetailModal({
  task,
  allTasks,
  projects,
  people,
  onClose,
  onRefresh,
  onSelectTask,
}: TaskDetailModalProps) {
  const [draft, setDraft] = useState<TaskDraft>(() => taskToDraft(task));
  const [saving, setSaving] = useState(false);

  function patchDraft(patch: Partial<TaskDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  const blockerTask = draft.blockedById
    ? allTasks.find((t) => t.id === draft.blockedById) || null
    : null;

  async function saveChanges() {
    if (!draft.title.trim() || saving) return;
    setSaving(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_task',
          id: task.id,
          title: draft.title.trim(),
          description: draft.description.trim() || null,
          status: draft.status,
          priority: draft.priority,
          estimated_hours: draft.estimatedHours,
          department: draft.department,
          project_id: draft.projectId,
          assignee_id: draft.assigneeId,
          blocked_by_id: draft.blockedById,
          start_date: draft.startDate,
          deadline: draft.deadline,
          is_my_task: draft.isMyTask,
          needs_pm_sync: draft.needsPmSync,
        }),
      });
      await onRefresh();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handlePromoteToProject() {
    if (saving) return;
    setSaving(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'promote_task_to_project',
          id: task.id,
        }),
      });
      await onRefresh();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleMilestone() {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'approve_milestone',
        id: task.id,
        approved: !task.is_milestone_approved,
      }),
    });
    await onRefresh();
    onClose();
  }

  async function handleDelete() {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_task', id: task.id }),
    });
    await onRefresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="flex h-[88vh] max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950 px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-zinc-800 px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
              {task.parent_task_id
                ? '↳ SUBTASK'
                : task.type === 'milestone'
                  ? task.is_milestone_approved
                    ? '🟢 MILESTONE APROBAT'
                    : '🟡 MILESTONE'
                  : '⚡ TASK'}
            </span>
            {!task.project_id && !task.parent_task_id && (
              <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-zinc-400">
                Task Ad-hoc (fără proiect)
              </span>
            )}
            {blockerTask && blockerTask.status !== 'done' && (
              <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] text-rose-300">
                🔒 Blocat de: {blockerTask.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!task.project_id && !task.parent_task_id && (
              <button
                type="button"
                disabled={saving}
                onClick={handlePromoteToProject}
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-40"
              >
                🚀 Promovează la Proiect
              </button>
            )}

            {task.type === 'milestone' && (
              <button
                type="button"
                onClick={handleToggleMilestone}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  task.is_milestone_approved
                    ? 'border border-zinc-700 bg-zinc-800 text-zinc-300'
                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                }`}
              >
                {task.is_milestone_approved
                  ? 'Anulează bulina verde'
                  : '🟢 Aprobă Milestone'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/15"
            >
              Șterge
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body 2 Coloane Aerisite */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-[1fr_340px]">
          {/* Coloana Stângă: Titlu, Descriere & Subtask-uri */}
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Titlu
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => patchDraft({ title: e.target.value })}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-base font-semibold text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Descriere, Specificații & Link-uri
              </label>
              <textarea
                rows={6}
                value={draft.description}
                onChange={(e) => patchDraft({ description: e.target.value })}
                placeholder="Adaugă detalii de execuție, link Google Drive / Figma / Notion, criterii de acceptare..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-xs leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Subtask-uri */}
            {!task.parent_task_id && (
              <SubtaskList
                task={task}
                allTasks={allTasks}
                people={people}
                projectId={draft.projectId}
                department={draft.department}
                assigneeId={draft.assigneeId}
                startDate={draft.startDate}
                deadline={draft.deadline}
                saving={saving}
                onSavingChange={setSaving}
                onRefresh={onRefresh}
                onSelectTask={onSelectTask}
              />
            )}
          </div>

          {/* Coloana Dreaptă: Proprietăți */}
          <TaskPropertiesPanel
            task={task}
            draft={draft}
            onDraftChange={patchDraft}
            allTasks={allTasks}
            projects={projects}
            people={people}
            onRefresh={onRefresh}
          />
        </div>

        {/* Footer Save */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-950 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-4 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            Anulează
          </button>
          <button
            type="button"
            disabled={!draft.title.trim() || saving}
            onClick={saveChanges}
            className="rounded-lg bg-emerald-600 px-5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            {saving ? 'Salvez...' : 'Salvează modificările'}
          </button>
        </div>
      </div>
    </div>
  );
}