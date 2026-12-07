'use client';

import { DEPARTMENTS, PRIORITY_META, TaskItem } from '../../../lib/pmp-types';
import { LEFT_COL_WIDTH } from '../constants';
import { TrackGrid } from './TrackGrid';
import type { GanttContext } from './types';

interface TaskRowsProps {
  gantt: GanttContext;
  task: TaskItem;
  showDeptDot?: boolean;
  projectStartIso?: string | null;
}

/** Rândul unui task pe Timeline, plus subtask-urile lui. */
export function TaskRows({ gantt, task: t, showDeptDot = false, projectStartIso }: TaskRowsProps) {
  const {
    timeline,
    tasks,
    personMap,
    taskMap,
    expandedTaskIds,
    setExpandedTaskIds,
    onOpenTaskModal,
  } = gantt;
  const { trackWidthPx, computeSpanPx } = timeline;

  const subtasks = tasks.filter((st) => st.parent_task_id === t.id);
  const isTaskExpanded = Boolean(expandedTaskIds[t.id]);
  const tSpan = computeSpanPx(t.start_date, t.deadline);
  const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
  const prio = PRIORITY_META[t.priority || 'medium'];
  const deptMeta = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
  const isBlocked = Boolean(
    t.blocked_by_id && taskMap.get(t.blocked_by_id)?.status !== 'done'
  );
  const isPrepTask = Boolean(
    projectStartIso && (t.start_date || t.deadline) && (t.start_date || t.deadline)! < projectStartIso
  );

  return (
    <div>
      <div className="group flex items-center border-t border-white/[0.03] text-xs transition hover:bg-white/[0.02]">
        <div
          style={{ width: `${LEFT_COL_WIDTH}px` }}
          className="sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-white/[0.06] bg-[#101115] py-2 pl-8 pr-4 group-hover:bg-[#14161c]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {subtasks.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setExpandedTaskIds((prev) => ({
                    ...prev,
                    [t.id]: !prev[t.id],
                  }))
                }
                className="text-[10px] text-zinc-500 hover:text-zinc-200"
              >
                {isTaskExpanded ? '▾' : '▸'}
              </button>
            ) : (
              <span className="text-[10px] text-zinc-700">└</span>
            )}

            <button
              type="button"
              onClick={() => onOpenTaskModal(t)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  t.type === 'milestone'
                    ? t.is_milestone_approved
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                    : t.status === 'done'
                      ? 'bg-emerald-500/60'
                      : prio.dot
                }`}
              />
              <span
                className={`truncate ${
                  t.status === 'done'
                    ? 'text-zinc-500 line-through'
                    : 'text-zinc-300 group-hover:text-white'
                }`}
              >
                {isBlocked ? '🔒 ' : ''}
                {t.title}
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-[10px] text-zinc-500">
            {isPrepTask && (
              <span
                title="Prep task — programat înainte de startul oficial al proiectului"
                className="rounded border border-sky-400/25 bg-sky-500/10 px-1 py-0.2 text-[9px] text-sky-300"
              >
                Prep
              </span>
            )}
            {t.needs_pm_sync && (
              <span
                title="De discutat cu Vlad (PM)"
                className="rounded bg-violet-500/20 px-1 py-0.2 text-[9px] text-violet-300"
              >
                💬 PM
              </span>
            )}
            {showDeptDot && (
              <span
                title={deptMeta.label}
                className={`h-1.5 w-1.5 rounded-full ${deptMeta.dotBg}`}
              />
            )}
            {subtasks.length > 0 && (
              <span className="font-mono">
                {subtasks.filter((s) => s.status === 'done').length}/{subtasks.length}
              </span>
            )}
            {assignee && <span>{assignee.split(' ')[0]}</span>}
          </div>
        </div>

        <div
          onClick={() => onOpenTaskModal(t)}
          style={{ width: `${trackWidthPx}px` }}
          className="relative h-8 shrink-0 cursor-pointer"
        >
          <TrackGrid rowKey={`t-${t.id}`} timeline={timeline} />

          {tSpan && (
            <>
              <div
                style={{
                  left: `${tSpan.leftPx}px`,
                  width: `${tSpan.widthPx}px`,
                }}
                className={`absolute top-2 h-4 rounded-md px-2 text-[10px] leading-4 transition ${
                  t.type === 'milestone'
                    ? t.is_milestone_approved
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'bg-amber-500/25 text-amber-200'
                    : t.status === 'done'
                      ? 'bg-white/[0.04] text-zinc-500'
                      : isPrepTask
                        ? 'border border-dashed border-sky-400/50 bg-sky-500/15 text-sky-200 group-hover:bg-sky-500/25'
                        : 'bg-white/[0.1] text-zinc-200 group-hover:bg-white/[0.16]'
                }`}
              >
                {tSpan.widthPx >= 110 && (
                  <span className="block truncate">{t.title}</span>
                )}
              </div>

              {tSpan.widthPx < 110 && (
                <span
                  style={{
                    left: `${tSpan.rightPx + 8}px`,
                  }}
                  className="pointer-events-none absolute top-2 whitespace-nowrap text-[11px] text-zinc-400"
                >
                  {t.title}
                  {assignee ? ` · ${assignee.split(' ')[0]}` : ''}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* SUBTASK-URI */}
      {isTaskExpanded &&
        subtasks.map((sub) => {
          const subSpan = computeSpanPx(sub.start_date, sub.deadline);
          return (
            <div
              key={sub.id}
              onClick={() => onOpenTaskModal(sub)}
              className="flex cursor-pointer items-center border-t border-white/[0.02] text-[11px] hover:bg-white/[0.02]"
            >
              <div
                style={{ width: `${LEFT_COL_WIDTH}px` }}
                className="sticky left-0 z-20 shrink-0 truncate border-r border-white/[0.06] bg-[#101115] py-1.5 pl-14 pr-4 text-zinc-500"
              >
                ↳ {sub.title}
              </div>
              <div
                style={{ width: `${trackWidthPx}px` }}
                className="relative h-7 shrink-0"
              >
                <TrackGrid rowKey={`sub-${sub.id}`} timeline={timeline} />
                {subSpan && (
                  <>
                    <div
                      style={{
                        left: `${subSpan.leftPx}px`,
                        width: `${subSpan.widthPx}px`,
                      }}
                      className="absolute top-2 h-3 rounded bg-white/[0.06]"
                    />
                    <span
                      style={{ left: `${subSpan.rightPx + 8}px` }}
                      className="pointer-events-none absolute top-1.5 whitespace-nowrap text-[10px] text-zinc-500"
                    >
                      {sub.title}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
