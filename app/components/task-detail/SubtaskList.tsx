'use client';

import { useState } from 'react';
import { DepartmentKey, Person, TaskItem } from '../../lib/pmp-types';
import { AlumniSearchPicker } from '../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../controls/CalendarRangePicker';

interface SubtaskListProps {
  task: TaskItem;
  allTasks: TaskItem[];
  people: Person[];
  /** Valorile curente (încă nesalvate) ale task-ului părinte, moștenite de subtask-urile noi. */
  projectId: string | null;
  department: DepartmentKey;
  assigneeId: string | null;
  startDate: string | null;
  deadline: string | null;
  /** Flag-ul `saving` e comun cu modalul: blochează și butoanele de salvare / promovare. */
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onRefresh: () => Promise<void>;
  onSelectTask: (nextTask: TaskItem) => void;
}

export function SubtaskList({
  task,
  allTasks,
  people,
  projectId,
  department,
  assigneeId,
  startDate,
  deadline,
  saving,
  onSavingChange,
  onRefresh,
  onSelectTask,
}: SubtaskListProps) {
  // Subtask creator inline
  const [subTitle, setSubTitle] = useState('');
  const [subAssigneeId, setSubAssigneeId] = useState<string | null>(null);
  const [subDeadline, setSubDeadline] = useState<string | null>(null);

  const subtasks = allTasks.filter((t) => t.parent_task_id === task.id);
  const doneSubtasks = subtasks.filter((s) => s.status === 'done').length;
  const subtaskPct = subtasks.length
    ? Math.round((doneSubtasks / subtasks.length) * 100)
    : 0;

  const personMap = new Map(people.map((p) => [p.id, p.full_name]));

  async function handleAddSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!subTitle.trim() || saving) return;
    onSavingChange(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: subTitle.trim(),
          type: 'task',
          project_id: projectId,
          parent_task_id: task.id,
          department,
          assignee_id: subAssigneeId || assigneeId,
          start_date: startDate,
          deadline: subDeadline || deadline,
          estimated_hours: 1,
          priority: 'medium',
        }),
      });
      setSubTitle('');
      setSubAssigneeId(null);
      setSubDeadline(null);
      await onRefresh();
    } finally {
      onSavingChange(false);
    }
  }

  async function toggleSubtaskDone(sub: TaskItem) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_task_done',
        id: sub.id,
        done: sub.status !== 'done',
      }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-200">
          ↳ Subtask-uri ({doneSubtasks}/{subtasks.length})
        </span>
        {subtasks.length > 0 && (
          <span className="font-mono text-xs text-emerald-400">
            {subtaskPct}%
          </span>
        )}
      </div>

      {subtasks.length > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${subtaskPct}%` }}
          />
        </div>
      )}

      <div className="space-y-1.5">
        {subtasks.map((sub) => (
          <div
            key={sub.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900 px-3 py-2 text-xs"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <input
                type="checkbox"
                checked={sub.status === 'done'}
                onChange={() => toggleSubtaskDone(sub)}
                className="h-3.5 w-3.5 rounded accent-emerald-500"
              />
              <button
                type="button"
                onClick={() => onSelectTask(sub)}
                className={`truncate text-left hover:text-emerald-300 ${
                  sub.status === 'done'
                    ? 'text-zinc-500 line-through'
                    : 'text-zinc-200'
                }`}
              >
                {sub.title}
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-[11px] text-zinc-400">
              {sub.assignee_id && (
                <span>{personMap.get(sub.assignee_id)?.split(' ')[0]}</span>
              )}
              {sub.deadline && <span className="font-mono">{sub.deadline}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Formular rapid adăugare subtask */}
      <form onSubmit={handleAddSubtask} className="space-y-2 border-t border-zinc-800/80 pt-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={subTitle}
            onChange={(e) => setSubTitle(e.target.value)}
            placeholder="+ Adaugă subtask nou..."
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500"
          />
          <button
            type="submit"
            disabled={!subTitle.trim() || saving}
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            Adaugă
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <AlumniSearchPicker
            people={people}
            tasks={allTasks}
            value={subAssigneeId}
            onChange={setSubAssigneeId}
            onPersonCreated={onRefresh}
            placeholder="Responsabil subtask (opțional)..."
          />
          <CalendarRangePicker
            startDate={subDeadline}
            endDate={subDeadline}
            onChange={(_, end) => setSubDeadline(end)}
            openUpward
            alignRight
          />
        </div>
      </form>
    </div>
  );
}
