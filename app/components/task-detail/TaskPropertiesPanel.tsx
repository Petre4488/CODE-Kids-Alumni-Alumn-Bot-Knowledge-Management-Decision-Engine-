'use client';

import {
  DEPARTMENTS,
  DepartmentKey,
  PRIORITY_META,
  PriorityKey,
  Person,
  Project,
  TaskItem,
} from '../../lib/pmp-types';
import { AlumniSearchPicker } from '../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../controls/CalendarRangePicker';

/** Valorile editabile ale unui task în modal, înainte de „Salvează modificările”. */
export interface TaskDraft {
  title: string;
  description: string;
  status: TaskItem['status'];
  priority: PriorityKey;
  estimatedHours: number;
  department: DepartmentKey;
  projectId: string | null;
  assigneeId: string | null;
  blockedById: string | null;
  startDate: string | null;
  deadline: string | null;
  isMyTask: boolean;
  needsPmSync: boolean;
}

export function taskToDraft(task: TaskItem): TaskDraft {
  return {
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority || 'medium',
    estimatedHours: Number(task.estimated_hours || 2),
    department: task.department,
    projectId: task.project_id,
    assigneeId: task.assignee_id,
    blockedById: task.blocked_by_id,
    startDate: task.start_date,
    deadline: task.deadline,
    isMyTask: task.is_my_task,
    needsPmSync: Boolean(task.needs_pm_sync),
  };
}

interface TaskPropertiesPanelProps {
  task: TaskItem;
  draft: TaskDraft;
  onDraftChange: (patch: Partial<TaskDraft>) => void;
  allTasks: TaskItem[];
  projects: Project[];
  people: Person[];
  onRefresh: () => Promise<void>;
}

export function TaskPropertiesPanel({
  task,
  draft,
  onDraftChange,
  allTasks,
  projects,
  people,
  onRefresh,
}: TaskPropertiesPanelProps) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 text-xs">
      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">
          Interval Calendar (Start → Deadline)
        </label>
        <CalendarRangePicker
          startDate={draft.startDate}
          endDate={draft.deadline}
          onChange={(s, e) => onDraftChange({ startDate: s, deadline: e })}
          alignRight
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Status</label>
        <select
          value={draft.status}
          onChange={(e) => onDraftChange({ status: e.target.value as TaskItem['status'] })}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200"
        >
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="waiting_review">Waiting Review</option>
          <option value="done">Done</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Responsabil (CRM)</label>
        <AlumniSearchPicker
          people={people}
          tasks={allTasks}
          value={draft.assigneeId}
          onChange={(assigneeId) => onDraftChange({ assigneeId })}
          onPersonCreated={onRefresh}
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Prioritate</label>
        <div className="grid grid-cols-4 gap-1">
          {(Object.keys(PRIORITY_META) as PriorityKey[]).map((pk) => {
            const meta = PRIORITY_META[pk];
            return (
              <button
                key={pk}
                type="button"
                onClick={() => onDraftChange({ priority: pk })}
                className={`rounded-md border py-1.5 text-[11px] font-medium transition ${
                  draft.priority === pk
                    ? `${meta.badgeBg} ${meta.badgeText} border-current`
                    : 'border-zinc-800 bg-zinc-900 text-zinc-500'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">
            Efort / Load (ore)
          </label>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={draft.estimatedHours}
            onChange={(e) => onDraftChange({ estimatedHours: Number(e.target.value) })}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-zinc-200"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">Departament</label>
          <select
            value={draft.department}
            onChange={(e) => onDraftChange({ department: e.target.value as DepartmentKey })}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-zinc-200"
          >
            {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
              <option key={k} value={k}>
                {DEPARTMENTS[k].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Proiect Părinte</label>
        <select
          value={draft.projectId || ''}
          onChange={(e) => onDraftChange({ projectId: e.target.value || null })}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-zinc-200"
        >
          <option value="">Task ad-hoc (fără proiect)</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">
          Dependință (Blocked by)
        </label>
        <select
          value={draft.blockedById || ''}
          onChange={(e) => onDraftChange({ blockedById: e.target.value || null })}
          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-zinc-200"
        >
          <option value="">Fără blocaj</option>
          {allTasks
            .filter((t) => t.id !== task.id)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.status})
              </option>
            ))}
        </select>
      </div>

      <label className="flex cursor-pointer items-center gap-2 pt-1 text-zinc-300">
        <input
          type="checkbox"
          checked={draft.isMyTask}
          onChange={(e) => onDraftChange({ isMyTask: e.target.checked })}
          className="accent-emerald-500"
        />
        <span>Apare în „Focusul Meu” (Dashboard)</span>
      </label>

      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-2 text-violet-200">
        <input
          type="checkbox"
          checked={draft.needsPmSync}
          onChange={(e) => onDraftChange({ needsPmSync: e.target.checked })}
          className="accent-violet-500"
        />
        <span>💬 De discutat cu Vlad (PM)</span>
      </label>
    </div>
  );
}
