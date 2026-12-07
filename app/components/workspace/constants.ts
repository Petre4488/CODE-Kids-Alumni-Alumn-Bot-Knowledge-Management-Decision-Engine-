import type { TaskItem } from '../../lib/pmp-types';
import type { ZoomScale } from './types';

export const KANBAN_COLUMNS: {
  id: TaskItem['status'];
  label: string;
  dot: string;
}[] = [
  { id: 'todo', label: 'To Do', dot: 'bg-zinc-500' },
  { id: 'in_progress', label: 'In Progress', dot: 'bg-sky-400' },
  { id: 'waiting_review', label: 'Waiting Review', dot: 'bg-amber-400' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-400' },
];

export const MONTHS_FULL = [
  'Ianuarie',
  'Februarie',
  'Martie',
  'Aprilie',
  'Mai',
  'Iunie',
  'Iulie',
  'August',
  'Septembrie',
  'Octombrie',
  'Noiembrie',
  'Decembrie',
];

export const LEFT_COL_WIDTH = 310;

export const ZOOM_CONFIG: Record<
  ZoomScale,
  { colWidth: number; initPast: number; initFuture: number; stepUnits: number }
> = {
  day: { colWidth: 64, initPast: 14, initFuture: 75, stepUnits: 30 },
  week: { colWidth: 42, initPast: 21, initFuture: 120, stepUnits: 45 },
  month: { colWidth: 96, initPast: 8, initFuture: 48, stepUnits: 20 },
  year: { colWidth: 112, initPast: 4, initFuture: 26, stepUnits: 12 },
};
