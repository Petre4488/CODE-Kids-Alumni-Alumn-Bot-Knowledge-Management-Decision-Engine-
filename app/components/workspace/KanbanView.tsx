'use client';

import { DEPARTMENTS, PRIORITY_META, Person, Project, TaskItem } from '../../lib/pmp-types';
import { KANBAN_COLUMNS } from './constants';

interface KanbanViewProps {
  visibleTasks: TaskItem[];
  personMap: Map<string, Person>;
  projectMap: Map<string, Project>;
  onOpenTaskModal: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
  draggedTaskId: string | null;
  setDraggedTaskId: (taskId: string | null) => void;
}

export function KanbanView({
  visibleTasks,
  personMap,
  projectMap,
  onOpenTaskModal,
  onRefresh,
  draggedTaskId,
  setDraggedTaskId,
}: KanbanViewProps) {
  async function updateTaskField(taskId: string, fields: Record<string, unknown>) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_task',
        id: taskId,
        ...fields,
      }),
    });
    await onRefresh();
  }

  return (
    <div className="flex-1 overflow-x-auto p-5">
      <div className="mx-auto grid min-w-[920px] max-w-6xl grid-cols-4 gap-4">
        {KANBAN_COLUMNS.map((col) => {
          const colTasks = visibleTasks.filter(
            (t) => t.status === col.id && !t.parent_task_id
          );

          return (
            <div
              key={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedTaskId) {
                  updateTaskField(draggedTaskId, { status: col.id });
                  setDraggedTaskId(null);
                }
              }}
              className="flex min-h-[500px] flex-col rounded-2xl bg-white/[0.02] p-3"
            >
              <div className="mb-3 flex items-center justify-between px-1 text-xs">
                <div className="flex items-center gap-2 font-medium text-zinc-300">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  <span>{col.label}</span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-2">
                {colTasks.map((t) => {
                  const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
                  const prio = PRIORITY_META[t.priority || 'medium'];
                  const proj = t.project_id ? projectMap.get(t.project_id) : null;
                  const assignee = t.assignee_id ? personMap.get(t.assignee_id) : null;

                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(t.id)}
                      onClick={() => onOpenTaskModal(t)}
                      className="cursor-pointer rounded-xl border border-white/[0.06] bg-[#16181F] p-3 text-xs transition hover:border-white/[0.15]"
                    >
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`h-1.5 w-1.5 rounded-full ${dept.dotBg}`} />
                          {dept.label}
                        </span>
                        <span className={prio.badgeText}>{prio.label}</span>
                      </div>

                      <p className="mt-2 font-medium text-zinc-100">{t.title}</p>

                      <p className="mt-1 truncate text-[11px] text-zinc-500">
                        {proj
                          ? `${proj.is_core_team ? '✦ ' : ''}${proj.title}`
                          : '⚡ Task ad-hoc'}
                      </p>

                      <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
                        <span>{assignee ? assignee.full_name : 'Nealocat'}</span>
                        {t.deadline && <span className="font-mono">{t.deadline.slice(5)}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
