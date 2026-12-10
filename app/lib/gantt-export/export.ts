// Zonă: client-only (modul gantt-export) — punctul de intrare: rânduri → coloane → SVG → fișier PDF/SVG.

import {
  BANNER_H,
  FOOTER_H,
  HEADER_H,
  MAX_UPSCALE,
  PAGE_MARGIN,
  PAPER_PT,
  drawingWidth,
} from './dimensions';
import { downloadSvgFile } from './output';
import { paginateRows } from './paginate';
import { savePdf } from './pdf';
import { getExportPalette, renderGanttSvg } from './svg';
import { pdfSafeSvg } from './text';
import { computeExportColumns } from './timeline';
import type { GanttExportOptions } from './types';

export async function exportGanttDocument(opts: GanttExportOptions): Promise<void> {
  const { title, subtitle, rows, todayIso, theme, range, format, page } = opts;
  if (rows.length === 0) {
    throw new Error('Nu rămâne nimic de exportat în selecția aleasă.');
  }

  const palette = getExportPalette(theme);
  const { columns, scale } = computeExportColumns(rows, todayIso, range);
  const render = (pageRows: typeof rows, pageLabel?: string) =>
    renderGanttSvg({ title, subtitle, todayIso, rows: pageRows, columns, scale, palette, pageLabel });

  const first = columns[0].startIso;
  const last = columns[columns.length - 1].endIso;

  if (format === 'svg') {
    downloadSvgFile(render(rows).markup, `Timeline_CODEKids_${first}_${last}.svg`);
    return;
  }

  let pageRows = [rows];
  if (page !== 'single') {
    // Câtă înălțime de desen încape pe o pagină, după scalarea la lățimea hârtiei
    const [paperW, paperH] = PAPER_PT[page];
    const width = drawingWidth(scale, columns.length);
    const drawScale = Math.min(MAX_UPSCALE, (paperW - 2 * PAGE_MARGIN) / width);
    const usableH = (paperH - 2 * PAGE_MARGIN) / drawScale;
    pageRows = paginateRows(rows, usableH - BANNER_H - HEADER_H - FOOTER_H);
  }

  const pages = pageRows.map((r, i) =>
    render(r, pageRows.length > 1 ? `Pagina ${i + 1} / ${pageRows.length}` : undefined)
  );

  await savePdf({
    pages: pages.map((p) => ({ ...p, markup: pdfSafeSvg(p.markup) })),
    mode: page,
    background: palette.bg,
    fileName: `Timeline_CODEKids_${first}_${last}.pdf`,
  });
}
