import type { DepartmentKey } from '../../lib/pmp-types';

/** Ordinea departamentelor pe Dashboard. */
export const DASHBOARD_DEPARTMENTS: DepartmentKey[] = [
  'Comunicare',
  'Comunitati',
  'Tehnic',
  'Coordonare Judeteana',
  'Board',
];

export interface DateBounds {
  todayStr: string;
  weekEndStr: string;
  in48hStr: string;
  formattedDate: string;
}

/** `busyId` e comun tuturor panourilor: același task poate apărea în două dintre ele. */
export interface BusyProps {
  busyId: string | null;
  setBusyId: (id: string | null) => void;
}
