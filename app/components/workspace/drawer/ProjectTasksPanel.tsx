'use client';

import type { ProjectDrawerState } from '../../../hooks/useProjectDrawer';
import { DEPARTMENTS, Person, Project, TaskItem } from '../../../lib/pmp-types';
import { AlumniSearchPicker } from '../../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../../controls/CalendarRangePicker';

interface ProjectTasksPanelProps {
  drawer: ProjectDrawerState;
  project: Project;
  people: Person[];
  tasks: TaskItem[];
  personMap: Map<string, Person>;
  taskMap: Map<string, TaskItem>;
  onOpenTaskModal: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
}

export function ProjectTasksPanel({
  drawer,
  project: selectedProject,
  people,
  tasks,
  personMap,
  taskMap,
  onOpenTaskModal,
  onRefresh,
}: ProjectTasksPanelProps) {
  const {
    drawerAddingTask,
    setDrawerAddingTask,
    drawerNewTaskTitle,
    setDrawerNewTaskTitle,
    drawerNewTaskType,
    setDrawerNewTaskType,
    drawerNewTaskAssignee,
    setDrawerNewTaskAssignee,
    drawerNewTaskDeadline,
    setDrawerNewTaskDeadline,
    handleCreateDrawerTask,
  } = drawer;

  async function toggleTaskDoneQuick(task: TaskItem) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_task_done',
        id: task.id,
        done: task.status !== 'done',
      }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <h4 className="font-medium text-zinc-200">
          Task-uri &amp; Milestone-uri (
          {
            tasks.filter(
              (t) => t.project_id === selectedProject.id && !t.parent_task_id
            ).length
          }
          )
        </h4>
        <button
          type="button"
          onClick={() => setDrawerAddingTask((a) => !a)}
          className="rounded-lg bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.14]"
        >
          + Adaugă task
        </button>
      </div>

      {drawerAddingTask && (
        <form
          onSubmit={handleCreateDrawerTask}
          className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0F1014] p-3"
        >
          <div className="flex gap-1.5">
            <select
              value={drawerNewTaskType}
              onChange={(e) =>
                setDrawerNewTaskType(e.target.value as 'task' | 'milestone')
              }
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-zinc-200"
            >
              <option value="task">Task</option>
              <option value="milestone">Milestone</option>
            </select>
            <input
              type="text"
              autoFocus
              required
              value={drawerNewTaskTitle}
              onChange={(e) => setDrawerNewTaskTitle(e.target.value)}
              placeholder="Titlu task sau prep task..."
              className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-100 focus:outline-none"
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <AlumniSearchPicker
              people={people}
              tasks={tasks}
              value={drawerNewTaskAssignee}
              onChange={setDrawerNewTaskAssignee}
              onPersonCreated={onRefresh}
              placeholder="Responsabil..."
            />
            <CalendarRangePicker
              startDate={drawerNewTaskDeadline}
              endDate={drawerNewTaskDeadline}
              onChange={(_, end) => setDrawerNewTaskDeadline(end)}
              alignRight
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerAddingTask(false)}
              className="px-2.5 py-1 text-[11px] text-zinc-500"
            >
              Anulează
            </button>
            <button
              type="submit"
              className="rounded-lg bg-zinc-100 px-3 py-1 text-[11px] font-medium text-zinc-900"
            >
              Salvează task
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-white/[0.05]">
        {tasks.filter(
          (t) => t.project_id === selectedProject.id && !t.parent_task_id
        ).length === 0 ? (
          <p className="py-4 text-center text-zinc-500">
            Niciun task definit încă în acest proiect.
          </p>
        ) : (
          tasks
            .filter((t) => t.project_id === selectedProject.id && !t.parent_task_id)
            .map((t) => {
              const assignee = t.assignee_id ? personMap.get(t.assignee_id) : null;
              const isBlocked = Boolean(
                t.blocked_by_id && taskMap.get(t.blocked_by_id)?.status !== 'done'
              );
              const subs = tasks.filter((s) => s.parent_task_id === t.id);

              return (
                <div
                  key={t.id}
                  className="group flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={t.status === 'done'}
                      onChange={() => toggleTaskDoneQuick(t)}
                      className="h-3.5 w-3.5 cursor-pointer rounded accent-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal(t)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`truncate font-medium group-hover:text-white ${
                          t.status === 'done'
                            ? 'text-zinc-500 line-through'
                            : 'text-zinc-200'
                        }`}
                      >
                        {t.type === 'milestone'
                          ? t.is_milestone_approved
                            ? '🟢 '
                            : '🟡 '
                          : isBlocked
                            ? '🔒 '
                            : ''}
                        {t.title}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
                        <span>
                          {assignee
                            ? `${assignee.full_name} (${DEPARTMENTS[assignee.department]?.label})`
                            : 'Nealocat'}
                        </span>
                        {subs.length > 0 && (
                          <span>
                            · ↳ {subs.filter((s) => s.status === 'done').length}/
                            {subs.length} subtask-uri
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {t.deadline && (
                      <span className="font-mono text-[10px] text-zinc-500">
                        {t.deadline.slice(5)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenTaskModal(t)}
                      className="rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                      title="Deschide detalii task"
                    >
                      ↗
                    </button>
                  </div>
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}
