export type WorkspaceMode = 'gantt' | 'kanban' | 'calendar' | 'database';
export type ZoomScale = 'day' | 'week' | 'month' | 'year';
export type ScopeFilter = 'all' | 'core_team' | 'alumni';

export interface TimelineColumn {
  key: string;
  label: string;
  subLabel?: string;
  yearTag?: string;
  isYearStart?: boolean;
  startIso: string;
  endIso: string;
  isCurrent: boolean;
  isWeekend: boolean;
}
