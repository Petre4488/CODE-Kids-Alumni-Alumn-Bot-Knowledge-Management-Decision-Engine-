// Zonă: client-only (modul gantt-export) — împarte rândurile pe pagini de înălțime fixă.

import { rowHeight } from './dimensions';
import type { ExportRow } from './types';

/**
 * Umple paginile pe rând. La trecerea pe pagina următoare, un titlu de secțiune nu rămâne singur
 * la final, iar un proiect rămâne împreună cu primul lui task.
 */
export function paginateRows(rows: ExportRow[], bodyBudget: number): ExportRow[][] {
  const pages: ExportRow[][] = [];
  let page: ExportRow[] = [];
  let used = 0;

  const startNewPage = (next: ExportRow) => {
    const carried: ExportRow[] = [];
    const last = () => page[page.length - 1];

    if (page.length > 1 && next.kind === 'task' && last().kind === 'project') {
      carried.unshift(page.pop()!);
    }
    if (page.length > 1 && last().kind === 'section') {
      carried.unshift(page.pop()!);
    }

    pages.push(page);
    page = carried;
    used = carried.reduce((sum, r) => sum + rowHeight(r), 0);
  };

  for (const row of rows) {
    const h = rowHeight(row);
    if (page.length > 0 && used + h > bodyBudget) startNewPage(row);
    page.push(row);
    used += h;
  }
  if (page.length > 0) pages.push(page);
  return pages;
}
