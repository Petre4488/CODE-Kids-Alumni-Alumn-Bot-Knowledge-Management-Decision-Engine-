'use client';

import { useEffect, useMemo, useState } from 'react';
import { addDays } from '../lib/date-utils';
import { Person, Project, TaskItem } from '../lib/pmp-types';
import { buildVladAgenda } from '../lib/summaries';
import {
  countByPulse,
  filterTasks,
  GroupByMode,
  groupTasks,
  PulseFilter,
} from '../lib/task-grouping';
import { BatchActionBar } from './tasks/BatchActionBar';
import { QuickAddBar } from './tasks/QuickAddBar';
import { StatusPulsePills } from './tasks/StatusPulsePills';
import { TaskRow } from './tasks/TaskRow';

interface TasksViewProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  onRefresh: () => Promise<void>;
  onOpenTaskModal: (task: TaskItem) => void;
  onAskAiContext: (prompt: string) => void;
}

export function TasksView({
  people,
  projects,
  tasks,
  onRefresh,
  onOpenTaskModal,
  onAskAiContext,
}: TasksViewProps) {
  const [pulseFilter, setPulseFilter] = useState<PulseFilter>('active');
  const [groupBy, setGroupBy] = useState<GroupByMode>('horizon');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('');

  // Batch Selection State
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copiedAgenda, setCopiedAgenda] = useState(false);

  const [todayIso, setTodayIso] = useState<string>('');
  const [tomorrowIso, setTomorrowIso] = useState<string>('');
  const [weekEndIso, setWeekEndIso] = useState<string>('');

  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    setTodayIso(t);
    setTomorrowIso(addDays(t, 1));
    setWeekEndIso(addDays(t, 7));
  }, []);

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const rootTasks = useMemo(
    () => tasks.filter((t) => !t.parent_task_id),
    [tasks]
  );

  const pulseCounts = useMemo(() => countByPulse(rootTasks, todayIso), [rootTasks, todayIso]);

  const filteredTasks = useMemo(
    () => filterTasks(rootTasks, { pulseFilter, deptFilter, searchQuery, todayIso }),
    [rootTasks, pulseFilter, deptFilter, searchQuery, todayIso]
  );

  const groupedSections = useMemo(
    () => groupTasks(filteredTasks, { groupBy, todayIso, weekEndIso, pulseFilter }),
    [filteredTasks, groupBy, todayIso, weekEndIso, pulseFilter]
  );

  const selectedIdList = Object.keys(selectedIds).filter((id) => selectedIds[id]);

  function copyVladAgenda() {
    navigator.clipboard.writeText(buildVladAgenda(rootTasks, projects));
    setCopiedAgenda(true);
    setTimeout(() => setCopiedAgenda(false), 2000);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-6 py-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">Task-uri</h1>
          <p className="text-xs text-zinc-500">
            Execuție zilnică · Task-uri independente și livrabile din proiecte
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {pulseFilter === 'pm_sync' && (
            <button
              type="button"
              onClick={copyVladAgenda}
              className="rounded-xl border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 font-medium text-violet-200 hover:bg-violet-500/25"
            >
              {copiedAgenda ? '✓ Agendă copiată!' : '📋 Copiază agenda Vlad (PM)'}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onAskAiContext(
                'Analizează lista mea de task-uri deschise (inclusiv cele fără proiect): ce ar trebui să prioritizez azi și ce pot delega?'
              )
            }
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/[0.08]"
          >
            <span className="mr-1.5 text-emerald-400">✦</span>
            Prioritizează cu AI
          </button>

          {/* Group By Switcher */}
          <div className="flex items-center rounded-xl bg-white/[0.03] p-0.5">
            {[
              { id: 'horizon', label: 'Orizont' },
              { id: 'status', label: 'Status' },
              { id: 'department', label: 'Departament' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupBy(g.id as GroupByMode)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  groupBy === g.id
                    ? 'bg-white/[0.1] text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* STATUS PULSE PILLS */}
      <StatusPulsePills
        pulseCounts={pulseCounts}
        pulseFilter={pulseFilter}
        setPulseFilter={setPulseFilter}
        deptFilter={deptFilter}
        setDeptFilter={setDeptFilter}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {/* SMART 1-LINE QUICK-ADD BAR (FĂRĂ PROIECT OBLIGATORIU) */}
      <QuickAddBar
        people={people}
        projects={projects}
        tasks={tasks}
        todayIso={todayIso}
        tomorrowIso={tomorrowIso}
        onRefresh={onRefresh}
      />

      {/* GROUPED TASK LISTS */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.06] bg-[#15171D] py-14 text-center text-xs text-zinc-500">
          Niciun task în acest filtru. Folosește bara de mai sus sau spune-i lui Alumn-Bot ce ai de făcut.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedSections.map((group) => (
            <section
              key={group.key}
              className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#15171D]"
            >
              <div className="flex items-center justify-between border-b border-white/[0.05] bg-white/[0.015] px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-medium text-zinc-200">
                  <span className={`h-2 w-2 rounded-full ${group.dot}`} />
                  <span>{group.title}</span>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {group.items.length}
                </span>
              </div>

              <div className="divide-y divide-white/[0.04]">
                {group.items.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    subtasks={tasks.filter((s) => s.parent_task_id === t.id)}
                    project={t.project_id ? projectMap.get(t.project_id) : null}
                    assignee={t.assignee_id ? personMap.get(t.assignee_id) : null}
                    todayIso={todayIso}
                    tomorrowIso={tomorrowIso}
                    isSelected={Boolean(selectedIds[t.id])}
                    onSelectedChange={(selected) =>
                      setSelectedIds((prev) => ({ ...prev, [t.id]: selected }))
                    }
                    onOpenTaskModal={onOpenTaskModal}
                    onRefresh={onRefresh}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* FLOATING BATCH ACTION BAR (LINEAR STYLE) */}
      <BatchActionBar
        selectedIdList={selectedIdList}
        setSelectedIds={setSelectedIds}
        onRefresh={onRefresh}
      />
    </div>
  );
}
