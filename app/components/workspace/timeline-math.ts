// Calcule pure pentru Timeline: coloanele pe zoom, dată → pixeli și barele unui proiect.

import { addDays, diffDays, isWeekendIso, MONTHS_SHORT } from '../../lib/date-utils';
import type { Project, TaskItem } from '../../lib/pmp-types';
import type { TimelineColumn, ZoomScale } from './types';

export function buildTimelineColumns(
  todayIso: string | null,
  zoomScale: ZoomScale,
  timelineRange: { past: number; future: number }
): TimelineColumn[] {
  if (!todayIso) return [];
  const total = timelineRange.past + timelineRange.future + 1;

  if (zoomScale === 'day' || zoomScale === 'week') {
    const startAnchor = addDays(todayIso, -timelineRange.past);
    return Array.from({ length: total }, (_, i) => {
      const d = addDays(startAnchor, i);
      const dayNum = d.slice(8, 10);
      const monthIdx = Number(d.slice(5, 7)) - 1;
      const yearStr = d.slice(0, 4);
      const isJanFirst = dayNum === '01' && monthIdx === 0;
      return {
        key: d,
        label:
          zoomScale === 'day'
            ? `${dayNum} ${MONTHS_SHORT[monthIdx]}`
            : dayNum,
        subLabel:
          d === todayIso
            ? 'Azi'
            : dayNum === '01' || i === 0
              ? `${MONTHS_SHORT[monthIdx]} ${yearStr.slice(2)}`
              : undefined,
        yearTag: isJanFirst ? yearStr : undefined,
        isYearStart: isJanFirst && i > 0,
        startIso: d,
        endIso: d,
        isCurrent: d === todayIso,
        isWeekend: isWeekendIso(d),
      };
    });
  }

  if (zoomScale === 'month') {
    // Luni-pe-săptămâni continuu
    const startAnchor = addDays(todayIso, -timelineRange.past * 7);
    return Array.from({ length: total }, (_, i) => {
      const wStart = addDays(startAnchor, i * 7);
      const wEnd = addDays(wStart, 6);
      const prevStart = i > 0 ? addDays(startAnchor, (i - 1) * 7) : wStart;
      const isNewYear = i > 0 && wStart.slice(0, 4) !== prevStart.slice(0, 4);
      const monthIdx = Number(wStart.slice(5, 7)) - 1;
      return {
        key: `w-${wStart}`,
        label: `${wStart.slice(8, 10)} ${MONTHS_SHORT[monthIdx]}`,
        subLabel: wStart.slice(0, 4),
        yearTag: isNewYear ? wStart.slice(0, 4) : undefined,
        isYearStart: isNewYear,
        startIso: wStart,
        endIso: wEnd,
        isCurrent: todayIso >= wStart && todayIso <= wEnd,
        isWeekend: false,
      };
    });
  }

  // zoomScale === 'year' -> Luni continue peste ani (ex: Aug 2026 -> Dec 2028 -> ...)
  const [baseY, baseM] = todayIso.split('-').map(Number);
  return Array.from({ length: total }, (_, i) => {
    const offsetMonths = i - timelineRange.past;
    const dt = new Date(Date.UTC(baseY, baseM - 1 + offsetMonths, 1));
    const y = dt.getUTCFullYear();
    const mIdx = dt.getUTCMonth();
    const mStart = dt.toISOString().slice(0, 10);
    const mEnd = new Date(Date.UTC(y, mIdx + 1, 0)).toISOString().slice(0, 10);
    const isJan = mIdx === 0;

    return {
      key: `m-${y}-${mIdx}`,
      label: MONTHS_SHORT[mIdx],
      subLabel: String(y),
      yearTag: isJan ? String(y) : undefined,
      isYearStart: isJan && i > 0,
      startIso: mStart,
      endIso: mEnd,
      isCurrent: todayIso >= mStart && todayIso <= mEnd,
      isWeekend: false,
    };
  });
}

/** Convertoarele dată → pixeli pentru fereastra curentă de coloane. */
export function createTimelineScale(
  timelineCols: TimelineColumn[],
  colWidth: number,
  todayIso: string | null
) {
  const trackWidthPx = timelineCols.length * colWidth;

  // Convertor exact Dată -> Pixeli pe track (aliniat la zi, săptămână și lună reală)
  function dateToPx(isoDate: string, edge: 'start' | 'end' = 'start'): number {
    if (timelineCols.length === 0) return 0;
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;
    if (isoDate < winStart) return 0;
    if (isoDate > winEnd) return trackWidthPx;

    for (let i = 0; i < timelineCols.length; i++) {
      const col = timelineCols[i];
      if (isoDate >= col.startIso && isoDate <= col.endIso) {
        const colDays = Math.max(1, diffDays(col.startIso, col.endIso) + 1);
        const dayOffset = diffDays(col.startIso, isoDate) + (edge === 'end' ? 1 : 0);
        return i * colWidth + (dayOffset / colDays) * colWidth;
      }
    }
    return 0;
  }

  function computeSpanPx(startIso: string | null, endIso: string | null) {
    if (timelineCols.length === 0 || !todayIso) return null;
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;

    const effStart = startIso || endIso || todayIso;
    const effEnd = endIso || effStart;
    if (effEnd < winStart || effStart > winEnd) return null;

    const leftPx = dateToPx(effStart, 'start');
    const rightPx = dateToPx(effEnd, 'end');
    const widthPx = Math.max(18, rightPx - leftPx);

    return { leftPx, widthPx, rightPx: leftPx + widthPx };
  }

  return { trackWidthPx, dateToPx, computeSpanPx };
}

type TimelineScale = ReturnType<typeof createTimelineScale>;

/** Bara proiectului plus „umbrele” de pregătire și de depășire a deadline-ului. */
export function computeProjectBars(
  proj: Project,
  allProjTasks: TaskItem[],
  timelineCols: TimelineColumn[],
  { dateToPx, computeSpanPx }: TimelineScale
) {
  // Calculăm Prep Runway (cel mai devreme task înainte de start_date) & Overrun (task după deadline)
  let earliestTaskStart: string | null = null;
  let latestTaskEnd: string | null = null;
  let prepTaskCount = 0;

  for (const t of allProjTasks) {
    const ts = t.start_date || t.deadline;
    const te = t.deadline || ts;
    if (ts && (!earliestTaskStart || ts < earliestTaskStart)) earliestTaskStart = ts;
    if (te && (!latestTaskEnd || te > latestTaskEnd)) latestTaskEnd = te;
    if (proj.start_date && ts && ts < proj.start_date) prepTaskCount++;
  }

  const effProjStart = proj.start_date || proj.deadline || earliestTaskStart;
  const effProjEnd = proj.deadline || proj.start_date || latestTaskEnd;

  const projSpan = computeSpanPx(effProjStart, effProjEnd);

  // Shadow bar de pregătire (de la cel mai devreme prep task până la startul oficial al proiectului)
  let prepShadow: { leftPx: number; widthPx: number } | null = null;
  if (
    timelineCols.length > 0 &&
    proj.start_date &&
    earliestTaskStart &&
    earliestTaskStart < proj.start_date
  ) {
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;
    if (proj.start_date >= winStart && earliestTaskStart <= winEnd) {
      const pLeft = dateToPx(earliestTaskStart, 'start');
      const pRight = dateToPx(proj.start_date, 'start');
      if (pRight > pLeft) {
        prepShadow = { leftPx: pLeft, widthPx: Math.max(10, pRight - pLeft) };
      }
    }
  }

  // Shadow bar de depășire (dacă vreun task trece de deadline-ul proiectului)
  let overrunShadow: { leftPx: number; widthPx: number } | null = null;
  if (
    timelineCols.length > 0 &&
    proj.deadline &&
    latestTaskEnd &&
    latestTaskEnd > proj.deadline
  ) {
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;
    if (latestTaskEnd >= winStart && proj.deadline <= winEnd) {
      const oLeft = dateToPx(proj.deadline, 'end');
      const oRight = dateToPx(latestTaskEnd, 'end');
      if (oRight > oLeft) {
        overrunShadow = { leftPx: oLeft, widthPx: Math.max(8, oRight - oLeft) };
      }
    }
  }

  return {
    earliestTaskStart,
    latestTaskEnd,
    prepTaskCount,
    effProjStart,
    effProjEnd,
    projSpan,
    prepShadow,
    overrunShadow,
  };
}

export type ProjectBars = ReturnType<typeof computeProjectBars>;
