'use client';

import { DEPARTMENTS, Project } from '../../../lib/pmp-types';
import { LEFT_COL_WIDTH } from '../constants';
import { computeProjectBars } from '../timeline-math';
import { InlineTaskForm } from './InlineTaskForm';
import { ProjectTrack } from './ProjectTrack';
import { TaskRows } from './TaskRows';
import type { GanttContext } from './types';

/** Un proiect pe Timeline: rândul lui, formularul inline și task-urile. */
export function ProjectRows({ gantt, project: proj }: { gantt: GanttContext; project: Project }) {
  const {
    timeline,
    forms,
    tasks,
    visibleTasks,
    personMap,
    projectMap,
    expandedProjectIds,
    setExpandedProjectIds,
    openProjectDrawer,
  } = gantt;
  const { inlineProjectId, setInlineProjectId } = forms;

  const meta = DEPARTMENTS[proj.department] || DEPARTMENTS.Board;
  const isExpanded = Boolean(expandedProjectIds[proj.id]);
  const rootTasks = visibleTasks.filter(
    (t) => t.project_id === proj.id && !t.parent_task_id
  );
  const allProjTasks = tasks.filter((t) => t.project_id === proj.id);
  const milestones = rootTasks.filter((t) => t.type === 'milestone');

  const bars = computeProjectBars(proj, allProjTasks, timeline.timelineCols, timeline);
  const { earliestTaskStart, prepTaskCount, prepShadow } = bars;

  const owner = proj.owner_id ? personMap.get(proj.owner_id) : null;
  const isProjectBlocked = Boolean(
    proj.blocked_by_project_id &&
      projectMap.get(proj.blocked_by_project_id)?.status !== 'completed'
  );

  return (
    <div
      className={`border-b border-white/[0.05] last:border-b-0 ${
        proj.is_core_team ? 'bg-amber-500/[0.015]' : ''
      }`}
    >
      <div className="group flex items-center transition hover:bg-white/[0.025]">
        <div
          style={{ width: `${LEFT_COL_WIDTH}px` }}
          className={`sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-white/[0.06] px-4 py-3 text-xs ${
            proj.is_core_team
              ? 'bg-[#141312] group-hover:bg-[#191714]'
              : 'bg-[#101115] group-hover:bg-[#15171d]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setExpandedProjectIds((prev) => ({
                  ...prev,
                  [proj.id]: !prev[proj.id],
                }))
              }
              className="text-zinc-500 hover:text-zinc-200"
            >
              {isExpanded ? '▾' : '▸'}
            </button>

            {proj.is_core_team ? (
              <span title="Core Team Project" className="shrink-0 text-[11px] text-amber-400">
                ✦
              </span>
            ) : (
              <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotBg}`} />
            )}

            <button
              type="button"
              onClick={() => openProjectDrawer(proj)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium text-zinc-100 group-hover:text-white">
                  {proj.title}
                </span>
                {prepShadow && (
                  <span
                    title={`Include ${prepTaskCount} prep task-uri din ${earliestTaskStart} până la startul ${proj.start_date}`}
                    className="shrink-0 rounded border border-sky-400/30 bg-sky-500/10 px-1 py-0.2 text-[9px] text-sky-300"
                  >
                    Prep
                  </span>
                )}
                {proj.needs_pm_sync && (
                  <span
                    title="De discutat cu Vlad (PM)"
                    className="shrink-0 rounded bg-violet-500/20 px-1 py-0.2 text-[9px] text-violet-300"
                  >
                    💬 PM
                  </span>
                )}
                {isProjectBlocked && (
                  <span title="Proiect blocat de alt proiect" className="text-[10px]">
                    🔒
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                <span>{meta.label}</span>
                {owner && <span>· {owner.full_name.split(' ')[0]}</span>}
              </div>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="font-mono text-[11px] text-zinc-400">{proj.progress}%</span>
            <button
              type="button"
              onClick={() => {
                setInlineProjectId(inlineProjectId === proj.id ? null : proj.id);
                setExpandedProjectIds((prev) => ({ ...prev, [proj.id]: true }));
              }}
              className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] text-zinc-200 opacity-0 transition hover:bg-white/[0.15] group-hover:opacity-100"
            >
              + Task
            </button>
          </div>
        </div>

        <ProjectTrack gantt={gantt} project={proj} bars={bars} milestones={milestones} />
      </div>

      {/* FORMULAR INLINE + TASK (sticky pe lățimea viewport-ului) */}
      {inlineProjectId === proj.id && <InlineTaskForm gantt={gantt} project={proj} />}

      {/* TASK-URI & SUBTASK-URI */}
      {isExpanded &&
        rootTasks.map((t) => (
          <TaskRows key={t.id} gantt={gantt} task={t} projectStartIso={proj.start_date} />
        ))}
    </div>
  );
}
