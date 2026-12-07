// Zonă: client-only (modul gantt-export) — tipurile exportului.

import type { Person, Project, TaskItem } from '../pmp-types';

export type GanttExportTheme = 'light' | 'dark';
export type GanttExportRange = 'auto' | '6m' | '12m' | '18m';

export interface GanttExportOptions {
  title: string;
  subtitle?: string;
  projects: Project[];
  tasks: TaskItem[];
  standaloneTasks: TaskItem[];
  personMap: Map<string, Person>;
  todayIso: string;
  theme: GanttExportTheme;
  range: GanttExportRange;
  includeTasks: boolean;
  format: 'pdf' | 'svg';
}

export interface ExportRow {
  kind: 'section' | 'project' | 'task';
  label: string;
  subLabel?: string;
  color: string;
  isCoreTeam?: boolean;
  progress?: number;
  startIso?: string | null;
  endIso?: string | null;
  prepStartIso?: string | null;
  overrunEndIso?: string | null;
  isMilestone?: boolean;
  isDone?: boolean;
  milestones?: { title: string; date: string; approved: boolean }[];
}
