// Zonă: client-only (modul gantt-export) — coloanele timeline-ului (zile, săptămâni sau luni).

import { MONTHS_SHORT, addDays, addMonthsFirstDay, diffDays, monthLastDay } from '../date-utils';
import type { ExportDateRange, ExportRow } from './types';

export type ExportScale = 'day' | 'week' | 'month';

export interface ExportColumn {
  label: string;
  sublabel: string;
  startIso: string;
  endIso: string;
  isYearStart: boolean;
  isWeekend: boolean;
}

export const MAX_MONTH_COLUMNS = 60;
const WEEKDAYS = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S'];

const parts = (iso: string) => iso.split('-').map(Number);
const weekdayOf = (iso: string) => {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/** ≤ 45 zile → zile, ≤ 200 zile → săptămâni, altfel luni. */
export function pickScale(range: ExportDateRange): ExportScale {
  const span = diffDays(range.from, range.to) + 1;
  return span <= 45 ? 'day' : span <= 200 ? 'week' : 'month';
}

function monthColumns(firstMonthIso: string, count: number): ExportColumn[] {
  const [year, month] = parts(firstMonthIso);
  return Array.from({ length: count }, (_, i) => {
    const dt = new Date(Date.UTC(year, month - 1 + i, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    return {
      label: MONTHS_SHORT[m],
      sublabel: String(y),
      startIso: dt.toISOString().slice(0, 10),
      endIso: monthLastDay(y, m),
      isYearStart: m === 0,
      isWeekend: false,
    };
  });
}

function dayColumns(range: ExportDateRange): ExportColumn[] {
  const columns: ExportColumn[] = [];
  for (let iso = range.from; iso <= range.to; iso = addDays(iso, 1)) {
    const [, month, day] = parts(iso);
    const weekday = weekdayOf(iso);
    columns.push({
      label: day === 1 || iso === range.from ? `${day} ${MONTHS_SHORT[month - 1]}` : String(day),
      sublabel: WEEKDAYS[weekday],
      startIso: iso,
      endIso: iso,
      isYearStart: iso.slice(5) === '01-01',
      isWeekend: weekday === 0 || weekday === 6,
    });
  }
  return columns;
}

function weekColumns(range: ExportDateRange): ExportColumn[] {
  const columns: ExportColumn[] = [];
  let start = addDays(range.from, -((weekdayOf(range.from) + 6) % 7));
  while (start <= range.to) {
    const end = addDays(start, 6);
    const [, month, day] = parts(start);
    columns.push({
      label: `${day} ${MONTHS_SHORT[month - 1]}`,
      sublabel: start.slice(0, 4),
      startIso: start,
      endIso: end,
      isYearStart: start.slice(0, 4) !== end.slice(0, 4) || start.slice(5) === '01-01',
      isWeekend: false,
    });
    start = addDays(start, 7);
  }
  return columns;
}

function autoMonthColumns(rows: ExportRow[], todayIso: string): ExportColumn[] {
  // Auto: acoperă toate proiectele și prep-urile, minim 10 luni din luna trecută
  const [baseY, baseM] = parts(todayIso);
  const startMonthIso = addMonthsFirstDay(baseY, baseM - 1, -1);
  let minIso = startMonthIso;
  let maxIso = addMonthsFirstDay(baseY, baseM - 1, 10);
  for (const r of rows) {
    for (const d of [r.prepStartIso, r.startIso, r.endIso, r.overrunEndIso]) {
      if (!d) continue;
      if (d < minIso) minIso = d;
      if (d > maxIso) maxIso = d;
    }
  }
  const [sy, sm] = parts(minIso);
  const [ey, em] = parts(maxIso);
  const count = Math.min(MAX_MONTH_COLUMNS, Math.max(8, (ey - sy) * 12 + (em - sm) + 2));
  return monthColumns(addMonthsFirstDay(sy, sm - 1, 0), count);
}

export function computeExportColumns(
  rows: ExportRow[],
  todayIso: string,
  range: ExportDateRange | null
): { columns: ExportColumn[]; scale: ExportScale } {
  if (!range) return { columns: autoMonthColumns(rows, todayIso), scale: 'month' };

  const scale = pickScale(range);
  if (scale === 'day') return { columns: dayColumns(range), scale };
  if (scale === 'week') return { columns: weekColumns(range), scale };

  const [fromY, fromM] = parts(range.from);
  const [toY, toM] = parts(range.to);
  const count = Math.min(MAX_MONTH_COLUMNS, (toY - fromY) * 12 + (toM - fromM) + 1);
  return { columns: monthColumns(addMonthsFirstDay(fromY, fromM - 1, 0), count), scale };
}
