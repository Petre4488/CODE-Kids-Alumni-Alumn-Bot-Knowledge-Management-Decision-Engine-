// Zonă: client-only (modul gantt-export) — punctul de intrare: rânduri → luni → SVG → fișier/PDF.

import { buildExportRows } from './rows';
import { getExportPalette, renderGanttSvg } from './svg';
import { computeExportMonths } from './timeline';
import { downloadSvgFile, openPrintWindow } from './output';
import type { GanttExportOptions } from './types';

export function exportGanttDocument(opts: GanttExportOptions) {
  const {
    title,
    subtitle,
    projects,
    tasks,
    standaloneTasks,
    personMap,
    todayIso,
    theme,
    range,
    includeTasks,
    format,
  } = opts;

  const palette = getExportPalette(theme);
  const rows = buildExportRows({
    projects,
    tasks,
    standaloneTasks,
    personMap,
    includeTasks,
    mutedColor: palette.muted,
  });
  const months = computeExportMonths(rows, todayIso, range);
  const svgMarkup = renderGanttSvg({ title, subtitle, todayIso, rows, months, palette });

  if (format === 'svg') {
    downloadSvgFile(svgMarkup, todayIso);
    return;
  }

  openPrintWindow(svgMarkup, title, palette);
}
