// Zonă: client-only (modul gantt-export) — SVG-ul unui rând de proiect sau de task (titlu întreg + bară).

import {
  PROJECT_LINE_H,
  PROJECT_ROW_H,
  TASK_LINE_H,
  rowLabelLines,
} from './dimensions';
import type { ExportPalette } from './svg';
import { esc, truncateText } from './text';
import type { ExportRow } from './types';

export interface RowContext {
  palette: ExportPalette;
  leftW: number;
  totalW: number;
  dateToX: (iso: string, edge?: 'start' | 'end') => number;
}

const FONT = 'Inter, Arial, sans-serif';
const shortDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

export function renderProjectRow(row: ExportRow, curY: number, h: number, ctx: RowContext): string[] {
  const { palette, leftW, dateToX } = ctx;
  const parts: string[] = [];
  const lines = rowLabelLines(row);
  // rândul crește când titlul are mai multe linii; barele rămân centrate vertical
  const dy = (h - PROJECT_ROW_H) / 2;
  const subY = curY + 30 + (lines.length - 1) * PROJECT_LINE_H;

  parts.push(`<circle cx="16" cy="${curY + 15}" r="3.5" fill="${row.color}"/>`);
  lines.forEach((line, i) => {
    parts.push(
      `<text x="26" y="${curY + 17 + i * PROJECT_LINE_H}" font-family="${FONT}" font-size="11" font-weight="600" fill="${palette.text}">${esc(line)}</text>`
    );
  });
  parts.push(
    `<text x="26" y="${subY}" font-family="${FONT}" font-size="9.5" fill="${palette.muted}">${esc(row.subLabel || '')}</text>`,
    `<text x="${leftW - 12}" y="${curY + 22 + dy}" text-anchor="end" font-family="monospace" font-size="10" font-weight="600" fill="${palette.muted}">${row.progress ?? 0}%</text>`
  );

  // Prep Shadow Bar
  if (row.prepStartIso && row.startIso) {
    const px1 = dateToX(row.prepStartIso, 'start');
    const px2 = dateToX(row.startIso, 'start');
    const pw = Math.max(6, px2 - px1);
    parts.push(
      `<rect x="${px1}" y="${curY + 10 + dy}" width="${pw}" height="18" rx="4" fill="url(#prepHatch)" stroke="${palette.prepStroke}" stroke-width="1" stroke-dasharray="3,2"/>`
    );
    if (pw >= 38) {
      parts.push(
        `<text x="${px1 + 6}" y="${curY + 22 + dy}" font-family="${FONT}" font-size="9" font-weight="600" fill="${palette.muted}">PREP</text>`
      );
    }
  }

  // Solid Project Bar
  if (row.startIso && row.endIso) {
    const x1 = dateToX(row.startIso, 'start');
    const x2 = dateToX(row.endIso, 'end');
    const w = Math.max(12, x2 - x1);
    const progW = Math.max(0, (w * (row.progress ?? 0)) / 100);

    parts.push(
      `<rect x="${x1}" y="${curY + 8 + dy}" width="${w}" height="22" rx="5" fill="${row.color}" fill-opacity="0.22" stroke="${row.color}" stroke-width="1.2"/>`,
      progW > 0
        ? `<rect x="${x1}" y="${curY + 8 + dy}" width="${progW}" height="22" rx="5" fill="${row.color}" fill-opacity="0.62"/>`
        : ''
    );

    // Numele întreg e în coloana din stânga; pe bară rămâne doar o etichetă scurtă
    if (w >= 95) {
      parts.push(
        `<text x="${x1 + 8}" y="${curY + 22 + dy}" font-family="${FONT}" font-size="10" font-weight="600" fill="${palette.text}">${esc(
          truncateText(row.label, Math.floor((w - 14) / 6))
        )}</text>`
      );
    } else {
      parts.push(
        `<text x="${x1 + w + 6}" y="${curY + 22 + dy}" font-family="${FONT}" font-size="10" font-weight="500" fill="${palette.muted}">${esc(
          truncateText(row.label, 28)
        )}</text>`
      );
    }
  }

  // Overrun tail
  if (row.endIso && row.overrunEndIso) {
    const ox1 = dateToX(row.endIso, 'end');
    const ox2 = dateToX(row.overrunEndIso, 'end');
    const ow = Math.max(6, ox2 - ox1);
    parts.push(
      `<rect x="${ox1}" y="${curY + 11 + dy}" width="${ow}" height="16" rx="3" fill="url(#overrunHatch)" stroke="#f43f5e" stroke-width="1" stroke-dasharray="2,2"/>`
    );
  }

  // Milestones
  (row.milestones || []).forEach((ms) => {
    const mx = dateToX(ms.date, 'start');
    const my = curY + 19 + dy;
    parts.push(
      `<polygon points="${mx},${my - 6} ${mx + 6},${my} ${mx},${my + 6} ${mx - 6},${my}" fill="${
        ms.approved ? '#10b981' : '#f59e0b'
      }" stroke="${palette.bg}" stroke-width="1.2"/>`
    );
  });

  return parts;
}

export function renderTaskRow(row: ExportRow, curY: number, h: number, ctx: RowContext): string[] {
  const { palette, leftW, totalW, dateToX } = ctx;
  const parts: string[] = [];
  const lines = rowLabelLines(row);
  const textColor = row.isDone ? palette.muted : palette.text;
  const decoration = row.isDone ? 'line-through' : 'none';
  // blocul de linii se centrează vertical în rând
  const top = curY + (h - lines.length * TASK_LINE_H) / 2;
  const baseline = (i: number) => top + 9.5 + i * TASK_LINE_H;

  parts.push(
    `<text x="32" y="${baseline(0)}" font-family="${FONT}" font-size="10" fill="${textColor}">└</text>`
  );
  lines.forEach((line, i) => {
    parts.push(
      `<text x="44" y="${baseline(i)}" font-family="${FONT}" font-size="10" fill="${textColor}" text-decoration="${decoration}">${esc(line)}</text>`
    );
  });
  if (row.subLabel) {
    parts.push(
      `<text x="${leftW - 12}" y="${baseline(0)}" text-anchor="end" font-family="${FONT}" font-size="9.5" fill="${palette.muted}">${esc(row.subLabel)}</text>`
    );
  }

  if (row.startIso && row.endIso) {
    const tx1 = dateToX(row.startIso, 'start');
    const tx2 = dateToX(row.endIso, 'end');
    const tw = Math.max(8, tx2 - tx1);
    const barY = curY + (h - 12) / 2;
    const dates =
      row.startIso === row.endIso
        ? shortDate(row.startIso)
        : `${shortDate(row.startIso)} – ${shortDate(row.endIso)}`;
    // lângă bară, intervalul de date; la capătul din dreapta trece în stânga barei
    const labelW = dates.length * 5;
    const fitsRight = tx1 + tw + 5 + labelW <= totalW - 8;
    parts.push(
      `<rect x="${tx1}" y="${barY}" width="${tw}" height="12" rx="3" fill="${
        row.isMilestone ? '#f59e0b' : row.color
      }" fill-opacity="${row.isDone ? '0.2' : '0.45'}"/>`,
      fitsRight
        ? `<text x="${tx1 + tw + 5}" y="${barY + 9}" font-family="${FONT}" font-size="9" fill="${palette.muted}">${esc(dates)}</text>`
        : `<text x="${tx1 - 5}" y="${barY + 9}" text-anchor="end" font-family="${FONT}" font-size="9" fill="${palette.muted}">${esc(dates)}</text>`
    );
  }

  return parts;
}
