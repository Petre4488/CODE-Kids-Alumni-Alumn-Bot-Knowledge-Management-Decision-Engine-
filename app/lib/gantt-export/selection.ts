// Zonă: client-only (modul gantt-export) — ce intră în export: departamente, proiecte, task-uri, interval.

import type { Person, Project, TaskItem } from '../pmp-types';
import { buildExportRows } from './rows';
import type { ExportDateRange, ExportRow, ExportSelection } from './types';

interface Span {
  from: string;
  to: string;
}

function rowSpan(row: ExportRow): Span | null {
  const dates = [row.prepStartIso, row.startIso, row.endIso, row.overrunEndIso].filter(
    (d): d is string => Boolean(d)
  );
  if (dates.length === 0) return null;
  return { from: dates.reduce((a, b) => (a < b ? a : b)), to: dates.reduce((a, b) => (a > b ? a : b)) };
}

const overlaps = (span: Span | null, range: ExportDateRange) =>
  span !== null && span.from <= range.to && span.to >= range.from;

/** Păstrează doar rândurile care ating intervalul; secțiunile goale dispar, iar contoarele se refac. */
export function filterRowsByRange(rows: ExportRow[], range: ExportDateRange | null): ExportRow[] {
  if (!range) return rows;

  const out: ExportRow[] = [];
  let i = 0;
  while (i < rows.length) {
    const section = rows[i];
    let end = i + 1;
    while (end < rows.length && rows[end].kind !== 'section') end++;
    const body = rows.slice(i + 1, end);
    i = end;

    // Grupuri: un proiect cu task-urile lui, sau task-uri ad-hoc luate pe rând
    const groups: ExportRow[][] = [];
    for (const row of body) {
      if (row.kind === 'project' || groups.length === 0) groups.push([row]);
      else groups[groups.length - 1].push(row);
    }

    const kept: ExportRow[] = [];
    let count = 0;
    for (const group of groups) {
      if (group[0].kind === 'project') {
        const tasks = group.slice(1).filter((t) => overlaps(rowSpan(t), range));
        if (overlaps(rowSpan(group[0]), range) || tasks.length > 0) {
          kept.push(group[0], ...tasks);
          count++;
        }
      } else {
        const tasks = group.filter((t) => overlaps(rowSpan(t), range));
        kept.push(...tasks);
        count += tasks.length;
      }
    }
    if (kept.length > 0) out.push({ ...section, count }, ...kept);
  }
  return out;
}

/** Aplică selecția (departamente, proiecte, status task-uri), apoi intervalul, și întoarce rândurile. */
export function buildSelectedRows({
  projects,
  tasks,
  personMap,
  selection,
  range,
  mutedColor,
}: {
  projects: Project[];
  tasks: TaskItem[];
  personMap: Map<string, Person>;
  selection: ExportSelection;
  range: ExportDateRange | null;
  mutedColor: string;
}): ExportRow[] {
  const departments = new Set<string>(selection.departments);
  const excluded = new Set(selection.excludedProjectIds);
  const includeTasks = selection.taskScope !== 'none';
  const statusOk = (t: TaskItem) => selection.taskScope !== 'open' || t.status !== 'done';

  const chosenProjects = projects.filter((p) => departments.has(p.department) && !excluded.has(p.id));
  const chosenIds = new Set(chosenProjects.map((p) => p.id));
  const chosenTasks = tasks.filter((t) => t.project_id && chosenIds.has(t.project_id) && statusOk(t));
  const standaloneTasks =
    includeTasks && selection.includeStandalone
      ? tasks.filter(
          (t) => !t.project_id && !t.parent_task_id && departments.has(t.department) && statusOk(t)
        )
      : [];

  const rows = buildExportRows({
    projects: chosenProjects,
    tasks: chosenTasks,
    standaloneTasks,
    personMap,
    includeTasks,
    mutedColor,
  });
  return filterRowsByRange(rows, range);
}

export function countRows(rows: ExportRow[]): { projects: number; tasks: number } {
  return {
    projects: rows.filter((r) => r.kind === 'project').length,
    tasks: rows.filter((r) => r.kind === 'task').length,
  };
}
