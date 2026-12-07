// Zonă: shared — filtrarea și gruparea task-urilor din ecranul „Task-uri” (funcții pure).

import { DEPARTMENTS, DepartmentKey, TaskItem } from './pmp-types';

export type PulseFilter =
  | 'active'
  | 'today'
  | 'overdue'
  | 'mine'
  | 'pm_sync'
  | 'standalone'
  | 'done';

export type GroupByMode = 'horizon' | 'status' | 'department';

/** Contoare pentru bara de Status Pulse. Primește doar task-urile rădăcină. */
export function countByPulse(rootTasks: TaskItem[], todayIso: string) {
  const active = rootTasks.filter((t) => t.status !== 'done').length;
  const today = todayIso
    ? rootTasks.filter((t) => t.status !== 'done' && t.deadline === todayIso).length
    : 0;
  const overdue = todayIso
    ? rootTasks.filter(
        (t) => t.status !== 'done' && Boolean(t.deadline && t.deadline < todayIso)
      ).length
    : 0;
  const mine = rootTasks.filter(
    (t) => t.status !== 'done' && (t.is_my_task || t.department === 'Board')
  ).length;
  const pmSync = rootTasks.filter(
    (t) => t.status !== 'done' && Boolean(t.needs_pm_sync)
  ).length;
  const standalone = rootTasks.filter(
    (t) => t.status !== 'done' && !t.project_id
  ).length;
  const done = rootTasks.filter((t) => t.status === 'done').length;

  return { active, today, overdue, mine, pmSync, standalone, done };
}

export function filterTasks(
  rootTasks: TaskItem[],
  {
    pulseFilter,
    deptFilter,
    searchQuery,
    todayIso,
  }: { pulseFilter: PulseFilter; deptFilter: string; searchQuery: string; todayIso: string }
) {
  const q = searchQuery.toLowerCase().trim();
  return rootTasks.filter((t) => {
    if (deptFilter && t.department !== deptFilter) return false;
    if (q && !t.title.toLowerCase().includes(q)) return false;

    if (pulseFilter === 'done') return t.status === 'done';
    if (t.status === 'done') return false;

    if (pulseFilter === 'today') return Boolean(todayIso && t.deadline === todayIso);
    if (pulseFilter === 'overdue') {
      return Boolean(todayIso && t.deadline && t.deadline < todayIso);
    }
    if (pulseFilter === 'mine') return t.is_my_task || t.department === 'Board';
    if (pulseFilter === 'pm_sync') return Boolean(t.needs_pm_sync);
    if (pulseFilter === 'standalone') return !t.project_id;
    return true;
  });
}

/** Grupare în funcție de modul ales. */
export function groupTasks(
  filteredTasks: TaskItem[],
  {
    groupBy,
    todayIso,
    weekEndIso,
    pulseFilter,
  }: { groupBy: GroupByMode; todayIso: string; weekEndIso: string; pulseFilter: PulseFilter }
) {
  if (groupBy === 'status') {
    const cols: { key: string; title: string; dot: string; items: TaskItem[] }[] = [
      { key: 'in_progress', title: 'In Progress', dot: 'bg-sky-400', items: [] },
      { key: 'todo', title: 'To Do', dot: 'bg-zinc-500', items: [] },
      { key: 'waiting_review', title: 'Waiting Review', dot: 'bg-amber-400', items: [] },
      { key: 'done', title: 'Done', dot: 'bg-emerald-400', items: [] },
    ];
    for (const t of filteredTasks) {
      const target = cols.find((c) => c.key === t.status) || cols[1];
      target.items.push(t);
    }
    return cols.filter((c) => c.items.length > 0 || pulseFilter === 'done');
  }

  if (groupBy === 'department') {
    const order: DepartmentKey[] = [
      'Board',
      'Tehnic',
      'Comunicare',
      'Comunitati',
      'Coordonare Judeteana',
    ];
    return order
      .map((dk) => ({
        key: dk,
        title: DEPARTMENTS[dk].label,
        dot: DEPARTMENTS[dk].dotBg,
        items: filteredTasks.filter((t) => t.department === dk),
      }))
      .filter((g) => g.items.length > 0);
  }

  // Default: Orizont (Triage zilnic)
  const overdueAndToday: TaskItem[] = [];
  const thisWeek: TaskItem[] = [];
  const later: TaskItem[] = [];
  const inboxNoDate: TaskItem[] = [];

  for (const t of filteredTasks) {
    if (!t.deadline) {
      inboxNoDate.push(t);
    } else if (todayIso && t.deadline <= todayIso) {
      overdueAndToday.push(t);
    } else if (weekEndIso && t.deadline <= weekEndIso) {
      thisWeek.push(t);
    } else {
      later.push(t);
    }
  }

  return [
    {
      key: 'today',
      title: 'Azi & Întârziate',
      dot: 'bg-rose-400',
      items: overdueAndToday,
    },
    {
      key: 'week',
      title: 'Următoarele 7 zile',
      dot: 'bg-sky-400',
      items: thisWeek,
    },
    {
      key: 'inbox',
      title: 'Fără termen (Inbox)',
      dot: 'bg-zinc-500',
      items: inboxNoDate,
    },
    {
      key: 'later',
      title: 'Mai târziu',
      dot: 'bg-emerald-400',
      items: later,
    },
  ].filter((g) => g.items.length > 0);
}
