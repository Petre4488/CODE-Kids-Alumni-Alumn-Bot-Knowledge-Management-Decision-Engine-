'use client';

import { useState } from 'react';
import { DEPARTMENTS, DepartmentKey, TaskItem } from '../../lib/pmp-types';
import { CalendarRangePicker } from '../controls/CalendarRangePicker';
import { BusyProps, DASHBOARD_DEPARTMENTS, DateBounds } from './constants';

interface FocusPanelProps extends BusyProps {
  tasks: TaskItem[];
  dateBounds: DateBounds | null;
  onRefresh: () => Promise<void>;
  onOpenTaskModal: (task: TaskItem) => void;
}

export function FocusPanel({
  tasks,
  dateBounds,
  busyId,
  setBusyId,
  onRefresh,
  onOpenTaskModal,
}: FocusPanelProps) {
  const [addingTask, setAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDept, setNewTaskDept] = useState<DepartmentKey>('Board');
  const [newTaskStart, setNewTaskStart] = useState<string | null>(null);
  const [newTaskEnd, setNewTaskEnd] = useState<string | null>(null);

  const myFocusTasks = tasks.filter(
    (t) =>
      (t.is_my_task || t.department === 'Board') &&
      t.status !== 'done' &&
      (!t.deadline || !dateBounds || t.deadline <= dateBounds.weekEndStr)
  );

  async function addQuickMyTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setBusyId('new-task');
    try {
      const fallbackToday = new Date().toISOString().slice(0, 10);
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: newTaskTitle.trim(),
          department: newTaskDept,
          start_date: newTaskStart || fallbackToday,
          deadline: newTaskEnd || newTaskStart || fallbackToday,
          is_my_task: true,
        }),
      });
      setNewTaskTitle('');
      setNewTaskStart(null);
      setNewTaskEnd(null);
      setAddingTask(false);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleTask(task: TaskItem) {
    setBusyId(task.id);
    try {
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
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="flex flex-col rounded-2xl border border-white/[0.06] bg-[#15171D] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-zinc-100">Focusul meu</h2>
          <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
            {myFocusTasks.length}
          </span>
        </div>
        <span className="text-[11px] text-zinc-500">Săptămâna curentă</span>
      </div>

      <div className="flex-1 divide-y divide-white/[0.05]">
        {myFocusTasks.map((t) => {
          const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
          return (
            <div
              key={t.id}
              className="group flex items-center justify-between gap-2.5 py-2.5 text-xs transition"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={t.status === 'done'}
                  disabled={busyId === t.id}
                  onChange={() => toggleTask(t)}
                  className="h-3.5 w-3.5 cursor-pointer rounded-full accent-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => onOpenTaskModal(t)}
                  className="truncate text-left text-zinc-200 transition group-hover:text-white"
                >
                  {t.title}
                </button>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400"
                  title={dept.label}
                >
                  <span className={`h-2 w-2 rounded-full ${dept.dotBg}`} />
                  <span className="hidden sm:inline">{dept.label}</span>
                </span>
                {t.deadline && (
                  <span className="font-mono text-[11px] text-zinc-500">
                    {t.deadline.slice(5)}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {myFocusTasks.length === 0 && !addingTask && (
          <p className="py-6 text-center text-xs text-zinc-500">
            Totul curat pentru săptămâna asta.
          </p>
        )}
      </div>

      {/* Progressive Add Row */}
      <div className="mt-2 pt-2">
        {!addingTask ? (
          <button
            type="button"
            onClick={() => setAddingTask(true)}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-500 transition hover:bg-white/[0.04] hover:text-zinc-300"
          >
            <span>+</span>
            <span>Adaugă un task...</span>
          </button>
        ) : (
          <form
            onSubmit={addQuickMyTask}
            className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0F1014] p-2.5 text-xs"
          >
            <input
              type="text"
              autoFocus
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setAddingTask(false);
              }}
              placeholder="Ce ai de făcut?"
              className="w-full bg-transparent px-1 py-1 text-zinc-100 placeholder-zinc-600 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={newTaskDept}
                  onChange={(e) => setNewTaskDept(e.target.value as DepartmentKey)}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-300"
                >
                  {DASHBOARD_DEPARTMENTS.map((k) => (
                    <option key={k} value={k}>
                      {DEPARTMENTS[k].label}
                    </option>
                  ))}
                </select>
                <div className="w-40">
                  <CalendarRangePicker
                    startDate={newTaskStart}
                    endDate={newTaskEnd}
                    onChange={(s, e) => {
                      setNewTaskStart(s);
                      setNewTaskEnd(e);
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddingTask(false)}
                  className="rounded-lg px-2.5 py-1 text-[11px] text-zinc-500 hover:text-zinc-300"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  disabled={!newTaskTitle.trim() || busyId === 'new-task'}
                  className="rounded-lg bg-zinc-100 px-3 py-1 text-[11px] font-medium text-zinc-900 hover:bg-white disabled:opacity-40"
                >
                  Salvează
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
