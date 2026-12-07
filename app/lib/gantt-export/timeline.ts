// Zonă: client-only (modul gantt-export) — intervalul de luni afișat pe timeline.

import { MONTHS_SHORT, addMonthsFirstDay, monthLastDay } from '../date-utils';
import type { ExportRow, GanttExportRange } from './types';

export interface ExportMonth {
  year: number;
  month: number;
  label: string;
  startIso: string;
  endIso: string;
}

export function computeExportMonths(
  rows: ExportRow[],
  todayIso: string,
  range: GanttExportRange
): ExportMonth[] {
  const [baseY, baseM] = todayIso.split('-').map(Number);
  let startMonthIso = addMonthsFirstDay(baseY, baseM - 1, -1);
  let endMonthCount = 12;

  if (range === '6m') {
    endMonthCount = 6;
  } else if (range === '12m') {
    endMonthCount = 12;
  } else if (range === '18m') {
    endMonthCount = 18;
  } else {
    // Auto: acoperă toate proiectele & prep tasks, minim 10 luni din luna trecută
    let minIso = startMonthIso;
    let maxIso = addMonthsFirstDay(baseY, baseM - 1, 10);
    for (const r of rows) {
      const dates = [r.prepStartIso, r.startIso, r.endIso, r.overrunEndIso].filter(
        (d): d is string => Boolean(d)
      );
      for (const d of dates) {
        if (d < minIso) minIso = d;
        if (d > maxIso) maxIso = d;
      }
    }
    const [sy, sm] = minIso.split('-').map(Number);
    const [ey, em] = maxIso.split('-').map(Number);
    startMonthIso = addMonthsFirstDay(sy, sm - 1, 0);
    endMonthCount = Math.min(36, Math.max(8, (ey - sy) * 12 + (em - sm) + 2));
  }

  const [sYear, sMonth] = startMonthIso.split('-').map(Number);
  const months = Array.from({ length: endMonthCount }, (_, i) => {
    const dt = new Date(Date.UTC(sYear, sMonth - 1 + i, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    return {
      year: y,
      month: m,
      label: MONTHS_SHORT[m],
      startIso: dt.toISOString().slice(0, 10),
      endIso: monthLastDay(y, m),
    };
  });

  return months;
}
