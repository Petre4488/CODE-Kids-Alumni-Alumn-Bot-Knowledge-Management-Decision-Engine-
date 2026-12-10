// Zonă: client-only (modul gantt-export) — dimensiunile desenului, comune SVG-ului și paginării.

import { wrapText } from './text';
import type { ExportScale } from './timeline';
import type { ExportRow } from './types';

export const LEFT_W = 390;
export const BANNER_H = 74;
export const HEADER_H = 44;
export const FOOTER_H = 38;
export const MIN_BODY_H = 120;

export const PAPER_PT = { a3: [1190.55, 841.89], a4: [841.89, 595.28] } as const;
export const PAGE_MARGIN = 20;
/** Cât poate fi mărit desenul ca să umple lățimea hârtiei */
export const MAX_UPSCALE = 1.3;

// Câte caractere încap pe o linie de titlu în coloana din stânga (estimare: fontul real diferă
// între SVG-ul de pe ecran și PDF, deci marja e conservatoare). Titlul întreg se rupe pe linii.
const PROJECT_LABEL_CHARS = 44;
const PROJECT_MAX_LINES = 2;
const TASK_LABEL_CHARS = 46;
const TASK_MAX_LINES = 3;

export const SECTION_ROW_H = 26;
export const PROJECT_ROW_H = 38;
export const PROJECT_LINE_H = 13;
export const TASK_ROW_H = 26;
export const TASK_LINE_H = 12;

/** Liniile titlului unui rând, așa cum se desenează în coloana din stânga. */
export function rowLabelLines(row: ExportRow): string[] {
  if (row.kind === 'section') return [row.label];
  return row.kind === 'project'
    ? wrapText(row.label, PROJECT_LABEL_CHARS, PROJECT_MAX_LINES)
    : wrapText(row.label, TASK_LABEL_CHARS, TASK_MAX_LINES);
}

/** Înălțimea crește cu numărul de linii al titlului; SVG-ul și paginarea o folosesc la fel. */
export function rowHeight(row: ExportRow): number {
  if (row.kind === 'section') return SECTION_ROW_H;
  const lines = rowLabelLines(row).length;
  return row.kind === 'project'
    ? PROJECT_ROW_H + (lines - 1) * PROJECT_LINE_H
    : Math.max(TASK_ROW_H, 14 + lines * TASK_LINE_H);
}

export function columnWidth(scale: ExportScale, columnCount: number): number {
  if (scale === 'day') return 34;
  if (scale === 'week') return 62;
  return columnCount > 16 ? 68 : 96;
}

export function drawingWidth(scale: ExportScale, columnCount: number): number {
  return LEFT_W + columnCount * columnWidth(scale, columnCount) + 24;
}
