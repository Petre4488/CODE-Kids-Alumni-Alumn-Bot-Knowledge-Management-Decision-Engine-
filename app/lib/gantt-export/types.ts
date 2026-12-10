// Zonă: client-only (modul gantt-export) — tipurile exportului.

import type { DepartmentKey } from '../pmp-types';

export type GanttExportTheme = 'light' | 'dark';
export type GanttPageMode = 'single' | 'a3' | 'a4';
export type GanttTaskScope = 'none' | 'all' | 'open';

/** Interval ales de utilizator (ISO YYYY-MM-DD, capete incluse). `null` = tot roadmap-ul. */
export interface ExportDateRange {
  from: string;
  to: string;
}

/** Ce intră în export: departamente, proiecte (prin excluderi) și task-uri. */
export interface ExportSelection {
  departments: DepartmentKey[];
  excludedProjectIds: string[];
  taskScope: GanttTaskScope;
  includeStandalone: boolean;
}

export interface GanttExportOptions {
  title: string;
  subtitle?: string;
  rows: ExportRow[];
  todayIso: string;
  theme: GanttExportTheme;
  range: ExportDateRange | null;
  format: 'pdf' | 'svg';
  page: GanttPageMode;
}

export interface ExportRow {
  kind: 'section' | 'project' | 'task';
  label: string;
  /** Doar la secțiuni: numărul de elemente afișat lângă titlu */
  count?: number;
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
