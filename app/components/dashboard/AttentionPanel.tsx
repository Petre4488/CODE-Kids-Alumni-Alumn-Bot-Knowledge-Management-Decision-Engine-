'use client';

import { DEPARTMENTS, Project, TaskItem } from '../../lib/pmp-types';
import type { BusyProps, DateBounds } from './constants';

interface AttentionPanelProps extends BusyProps {
  projects: Project[];
  tasks: TaskItem[];
  dateBounds: DateBounds | null;
  onRefresh: () => Promise<void>;
  onOpenTaskModal: (task: TaskItem) => void;
}

export function AttentionPanel({
  projects,
  tasks,
  dateBounds,
  busyId,
  setBusyId,
  onRefresh,
  onOpenTaskModal,
}: AttentionPanelProps) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const pmSyncProjects = projects.filter(
    (p) => p.needs_pm_sync && p.status !== 'completed'
  );

  const criticalItems = tasks.filter((t) => {
    if (t.needs_pm_sync && t.status !== 'done') return true;
    if (t.status === 'done' && (t.type !== 'milestone' || t.is_milestone_approved)) return false;
    if (t.type === 'milestone' && !t.is_milestone_approved && t.status === 'waiting_review') {
      return true;
    }
    return Boolean(dateBounds && t.deadline && t.deadline <= dateBounds.in48hStr);
  });

  const totalAttentionCount = pmSyncProjects.length + criticalItems.length;

  async function approveMilestone(task: TaskItem) {
    setBusyId(task.id);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve_milestone',
          id: task.id,
          approved: true,
        }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  async function clearPmSync(kind: 'task' | 'project', id: string) {
    setBusyId(id);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: kind === 'project' ? 'update_project' : 'update_task',
          id,
          needs_pm_sync: false,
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
          <h2 className="text-sm font-medium text-zinc-100">Necesită atenție</h2>
          {totalAttentionCount > 0 && (
            <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 font-mono text-[11px] text-rose-300">
              {totalAttentionCount}
            </span>
          )}
        </div>
        <span className="text-[11px] text-zinc-500">
          Vlad (PM) · Termene &lt;48h · Milestone-uri
        </span>
      </div>

      <div className="flex-1 space-y-2">
        {totalAttentionCount === 0 ? (
          <div className="flex h-full min-h-[140px] items-center justify-center text-xs text-zinc-500">
            Niciun deadline critic, milestone blocat sau subiect pentru Vlad (PM).
          </div>
        ) : (
          <>
            {/* Proiecte marcate de discutat cu Vlad (PM) */}
            {pmSyncProjects.map((proj) => (
              <div
                key={`pm-proj-${proj.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-violet-500/25 bg-violet-500/[0.08] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                      💬 Vlad (PM)
                    </span>
                    <span className="truncate font-medium text-zinc-100">
                      {proj.title}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    Proiect · {DEPARTMENTS[proj.department]?.label}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === proj.id}
                  onClick={() => clearPmSync('project', proj.id)}
                  className="shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/[0.1]"
                >
                  ✓ Discutat
                </button>
              </div>
            ))}

            {/* Task-uri critice / milestone-uri / Vlad PM */}
            {criticalItems.map((t) => {
              const isOverdue = Boolean(
                dateBounds && t.deadline && t.deadline < dateBounds.todayStr
              );
              const proj = t.project_id ? projectMap.get(t.project_id) : null;
              return (
                <div
                  key={t.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                    t.needs_pm_sync
                      ? 'border-violet-500/25 bg-violet-500/[0.07] hover:bg-violet-500/[0.11]'
                      : 'border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal(t)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {t.needs_pm_sync ? (
                        <span className="shrink-0 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                          💬 Vlad (PM)
                        </span>
                      ) : (
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            t.type === 'milestone'
                              ? 'bg-amber-400'
                              : isOverdue
                                ? 'bg-rose-400'
                                : 'bg-amber-400'
                          }`}
                        />
                      )}
                      <span className="truncate font-medium text-zinc-100">
                        {t.title}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-4 text-[11px] text-zinc-500">
                      {proj ? proj.title : DEPARTMENTS[t.department]?.label} ·{' '}
                      <span className={isOverdue ? 'text-rose-400' : 'text-zinc-400'}>
                        {t.deadline || 'Fără termen'}
                      </span>
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {t.needs_pm_sync && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => clearPmSync('task', t.id)}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-white/[0.1]"
                      >
                        ✓ Discutat
                      </button>
                    )}
                    {t.type === 'milestone' && !t.is_milestone_approved && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => approveMilestone(t)}
                        className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Aprobă
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
