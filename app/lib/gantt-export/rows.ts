// Zonă: client-only (modul gantt-export) — lista plată de rânduri (secțiuni, proiecte, task-uri).

import { DEPARTMENTS, Person, Project, TaskItem } from '../pmp-types';
import type { ExportRow } from './types';

const DEPT_HEX: Record<string, string> = {
  Tehnic: '#0ea5e9',
  Comunicare: '#ec4899',
  Comunitati: '#10b981',
  'Coordonare Judeteana': '#f97316',
  Board: '#8b5cf6',
};

export function buildExportRows({
  projects,
  tasks,
  standaloneTasks,
  personMap,
  includeTasks,
  mutedColor,
}: {
  projects: Project[];
  tasks: TaskItem[];
  standaloneTasks: TaskItem[];
  personMap: Map<string, Person>;
  includeTasks: boolean;
  mutedColor: string;
}): ExportRow[] {
  const rows: ExportRow[] = [];
  const coreProjects = projects.filter((p) => p.is_core_team);
  const alumniProjects = projects.filter((p) => !p.is_core_team);

  const pushProjectGroup = (list: Project[], sectionTitle: string, isCoreSection: boolean) => {
    if (list.length === 0) return;
    rows.push({
      kind: 'section',
      label: sectionTitle,
      count: list.length,
      color: isCoreSection ? '#d97706' : mutedColor,
      isCoreTeam: isCoreSection,
    });

    for (const proj of list) {
      const projTasks = tasks.filter((t) => t.project_id === proj.id && !t.parent_task_id);
      const allProjTasks = tasks.filter((t) => t.project_id === proj.id);

      let earliestTaskStart: string | null = null;
      let latestTaskEnd: string | null = null;
      for (const t of allProjTasks) {
        const ts = t.start_date || t.deadline;
        const te = t.deadline || ts;
        if (ts && (!earliestTaskStart || ts < earliestTaskStart)) earliestTaskStart = ts;
        if (te && (!latestTaskEnd || te > latestTaskEnd)) latestTaskEnd = te;
      }

      const pStart = proj.start_date || proj.deadline || earliestTaskStart;
      const pEnd = proj.deadline || proj.start_date || latestTaskEnd;
      const prepStart =
        pStart && earliestTaskStart && earliestTaskStart < pStart ? earliestTaskStart : null;
      const overrunEnd =
        pEnd && latestTaskEnd && latestTaskEnd > pEnd ? latestTaskEnd : null;

      const owner = proj.owner_id ? personMap.get(proj.owner_id)?.full_name : null;
      const deptColor = proj.is_core_team
        ? '#f59e0b'
        : DEPT_HEX[proj.department] || '#64748b';

      rows.push({
        kind: 'project',
        label: `${proj.is_core_team ? '✦ ' : ''}${proj.title}`,
        subLabel: `${DEPARTMENTS[proj.department]?.label || proj.department}${
          owner ? ` · ${owner.split(' ')[0]}` : ''
        }`,
        color: deptColor,
        isCoreTeam: proj.is_core_team,
        progress: proj.progress,
        startIso: pStart,
        endIso: pEnd,
        prepStartIso: prepStart,
        overrunEndIso: overrunEnd,
        milestones: projTasks
          .filter((t) => t.type === 'milestone' && t.deadline)
          .map((m) => ({
            title: m.title,
            date: m.deadline!,
            approved: Boolean(m.is_milestone_approved),
          })),
      });

      if (includeTasks) {
        for (const t of projTasks) {
          const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
          rows.push({
            kind: 'task',
            label: t.title,
            subLabel: assignee ? assignee.split(' ')[0] : undefined,
            color: deptColor,
            startIso: t.start_date || t.deadline,
            endIso: t.deadline || t.start_date,
            isMilestone: t.type === 'milestone',
            isDone: t.status === 'done',
          });
        }
      }
    }
  };

  pushProjectGroup(coreProjects, '✦ Core Team Projects', true);
  pushProjectGroup(alumniProjects, '◎ Proiecte Departamente Alumni', false);

  if (includeTasks && standaloneTasks.length > 0) {
    rows.push({
      kind: 'section',
      label: '⚡ Task-uri Ad-hoc / Fără proiect',
      count: standaloneTasks.length,
      color: mutedColor,
    });
    for (const t of standaloneTasks) {
      const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
      rows.push({
        kind: 'task',
        label: t.title,
        subLabel: assignee ? assignee.split(' ')[0] : undefined,
        color: DEPT_HEX[t.department] || '#64748b',
        startIso: t.start_date || t.deadline,
        endIso: t.deadline || t.start_date,
        isMilestone: t.type === 'milestone',
        isDone: t.status === 'done',
      });
    }
  }

  return rows;
}
