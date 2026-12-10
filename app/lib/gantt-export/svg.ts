// Zonă: client-only (modul gantt-export) — randarea SVG a timeline-ului.

import { diffDays } from '../date-utils';
import { BANNER_H, FOOTER_H, HEADER_H, LEFT_W, MIN_BODY_H, columnWidth, rowHeight } from './dimensions';
import { renderProjectRow, renderTaskRow, type RowContext } from './svg-rows';
import { esc } from './text';
import type { ExportColumn, ExportScale } from './timeline';
import type { ExportRow, GanttExportTheme } from './types';

export function getExportPalette(theme: GanttExportTheme) {
  const isLight = theme === 'light';
  const palette = isLight
    ? {
        bg: '#ffffff',
        headerBg: '#f8fafc',
        rowAlt: '#f8fafc',
        sectionBg: '#f1f5f9',
        sectionCoreBg: '#fffbeb',
        text: '#0f172a',
        muted: '#64748b',
        grid: '#e2e8f0',
        yearLine: '#6366f1',
        barBg: '#e2e8f0',
        prepStroke: '#94a3b8',
        today: '#059669',
        border: '#cbd5e1',
      }
    : {
        bg: '#0f1116',
        headerBg: '#151821',
        rowAlt: '#13161e',
        sectionBg: '#191d28',
        sectionCoreBg: '#231e14',
        text: '#f4f4f5',
        muted: '#a1a1aa',
        grid: '#232734',
        yearLine: '#818cf8',
        barBg: '#272b38',
        prepStroke: '#71717a',
        today: '#10b981',
        border: '#2e3342',
      };
  return palette;
}

export type ExportPalette = ReturnType<typeof getExportPalette>;

const formatDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

export interface RenderedGantt {
  markup: string;
  width: number;
  height: number;
}

export function renderGanttSvg({
  title,
  subtitle,
  todayIso,
  rows,
  columns: months,
  scale,
  palette,
  pageLabel,
}: {
  title: string;
  subtitle?: string;
  todayIso: string;
  rows: ExportRow[];
  columns: ExportColumn[];
  scale: ExportScale;
  palette: ExportPalette;
  pageLabel?: string;
}): RenderedGantt {
  // 3. Dimensiuni geometrice SVG
  const leftW = LEFT_W;
  const colW = columnWidth(scale, months.length);
  const trackW = months.length * colW;
  const totalW = leftW + trackW + 24;
  const topBannerH = BANNER_H;
  const headerH = HEADER_H;

  const rowHeights = rows.map((r) => rowHeight(r));
  const bodyH = rowHeights.reduce((a, b) => a + b, 0);
  const footerH = FOOTER_H;
  const totalH = topBannerH + headerH + Math.max(MIN_BODY_H, bodyH) + footerH;

  const dateToX = (iso: string, edge: 'start' | 'end' = 'start'): number => {
    const first = months[0].startIso;
    const last = months[months.length - 1].endIso;
    if (iso <= first) return leftW;
    if (iso >= last) return leftW + trackW;

    for (let i = 0; i < months.length; i++) {
      const m = months[i];
      if (iso >= m.startIso && iso <= m.endIso) {
        const daysInM = diffDays(m.startIso, m.endIso) + 1;
        const offset = diffDays(m.startIso, iso) + (edge === 'end' ? 1 : 0);
        return leftW + i * colW + (offset / daysInM) * colW;
      }
    }
    return leftW;
  };

  const todayX =
    todayIso >= months[0].startIso && todayIso <= months[months.length - 1].endIso
      ? dateToX(todayIso, 'start')
      : null;

  // 4. Construim elementele SVG
  const svgParts: string[] = [];

  svgParts.push(
    `<defs>
      <pattern id="prepHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="${palette.prepStroke}" stroke-width="2" stroke-opacity="0.45"/>
      </pattern>
      <pattern id="overrunHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke="#f43f5e" stroke-width="1.8" stroke-opacity="0.5"/>
      </pattern>
    </defs>`
  );

  // Fundal
  svgParts.push(`<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${palette.bg}"/>`);

  // Banner sus
  svgParts.push(
    `<rect x="0" y="0" width="${totalW}" height="${topBannerH}" fill="${palette.headerBg}"/>`,
    `<line x1="0" y1="${topBannerH}" x2="${totalW}" y2="${topBannerH}" stroke="${palette.border}" stroke-width="1"/>`,
    `<text x="20" y="30" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" fill="${palette.text}">${esc(
      title
    )}</text>`,
    `<text x="20" y="50" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="11" fill="${palette.muted}">${esc(
      subtitle ||
        `CODE Kids Alumni · Fundația Progress · Interval ${formatDate(months[0].startIso)} – ${formatDate(
          months[months.length - 1].endIso
        )}`
    )}</text>`,
    `<text x="${totalW - 20}" y="30" text-anchor="end" font-family="monospace" font-size="11" fill="${palette.muted}">Exportat: ${esc(
      todayIso
    )}</text>`
  );

  // Legendă compactă în colțul dreapta sus
  // La desene înguste (intervale scurte) legenda coboară sub subtitlu, ca să nu se suprapună
  const narrow = totalW < 980;
  const legY = narrow ? 66 : 50;
  const legEnd = narrow ? 415 : totalW;
  svgParts.push(
    `<rect x="${legEnd - 395}" y="${legY - 9}" width="18" height="9" rx="2" fill="url(#prepHatch)" stroke="${palette.prepStroke}" stroke-dasharray="2,2"/>`,
    `<text x="${legEnd - 372}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Prep Shadow</text>`,
    `<rect x="${legEnd - 295}" y="${legY - 9}" width="18" height="9" rx="2" fill="#0ea5e9" fill-opacity="0.75"/>`,
    `<text x="${legEnd - 272}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Proiect activ</text>`,
    `<rect x="${legEnd - 195}" y="${legY - 9}" width="18" height="9" rx="2" fill="#f59e0b" fill-opacity="0.75"/>`,
    `<text x="${legEnd - 172}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Core Team</text>`,
    `<polygon points="${legEnd - 95},${legY - 9} ${legEnd - 90},${legY - 4} ${legEnd - 95},${legY + 1} ${legEnd - 100},${legY - 4}" fill="#f59e0b"/>`,
    `<text x="${legEnd - 84}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Milestone</text>`
  );

  // Header coloane luni
  const hdrTop = topBannerH;
  svgParts.push(
    `<rect x="0" y="${hdrTop}" width="${totalW}" height="${headerH}" fill="${palette.headerBg}"/>`,
    `<line x1="0" y1="${hdrTop + headerH}" x2="${totalW}" y2="${hdrTop + headerH}" stroke="${palette.border}" stroke-width="1"/>`,
    `<line x1="${leftW}" y1="${hdrTop}" x2="${leftW}" y2="${totalH - footerH}" stroke="${palette.border}" stroke-width="1"/>`,
    `<text x="16" y="${hdrTop + 26}" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="${palette.muted}">Proiecte &amp; Livrabile</text>`
  );

  months.forEach((m, idx) => {
    const x = leftW + idx * colW;
    const isNewYear = m.isYearStart && idx > 0;
    const isCurrentMonth = todayIso >= m.startIso && todayIso <= m.endIso;
    const labelSize = scale === 'month' ? 11 : 9.5;

    if (m.isWeekend) {
      svgParts.push(
        `<rect x="${x}" y="${hdrTop + headerH}" width="${colW}" height="${totalH - footerH - hdrTop - headerH}" fill="${palette.sectionBg}" fill-opacity="0.7"/>`
      );
    }

    svgParts.push(
      `<line x1="${x}" y1="${hdrTop}" x2="${x}" y2="${totalH - footerH}" stroke="${
        isNewYear ? palette.yearLine : palette.grid
      }" stroke-width="${isNewYear ? 1.6 : 1}" stroke-dasharray="${isNewYear ? '4,3' : ''}"/>`,
      `<text x="${x + colW / 2}" y="${hdrTop + 19}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${labelSize}" font-weight="${
        isCurrentMonth ? '700' : '600'
      }" fill="${isCurrentMonth ? palette.today : palette.text}">${esc(m.label)}</text>`,
      `<text x="${x + colW / 2}" y="${hdrTop + 34}" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${
        isNewYear ? palette.yearLine : palette.muted
      }">${esc(m.sublabel)}</text>`
    );
  });

  // Rânduri proiecte & task-uri
  let curY = hdrTop + headerH;
  const rowCtx: RowContext = { palette, leftW, totalW, dateToX };

  rows.forEach((row, rIdx) => {
    const h = rowHeights[rIdx];

    if (row.kind === 'section') {
      svgParts.push(
        `<rect x="0" y="${curY}" width="${totalW}" height="${h}" fill="${
          row.isCoreTeam ? palette.sectionCoreBg : palette.sectionBg
        }"/>`,
        `<line x1="0" y1="${curY + h}" x2="${totalW}" y2="${curY + h}" stroke="${palette.grid}" stroke-width="1"/>`,
        `<text x="16" y="${curY + 17}" font-family="Inter, Arial, sans-serif" font-size="10.5" font-weight="700" fill="${row.color}">${esc(
          row.count === undefined ? row.label : `${row.label} (${row.count})`
        )}</text>`
      );
      curY += h;
      return;
    }

    if (rIdx % 2 === 1) {
      svgParts.push(
        `<rect x="0" y="${curY}" width="${totalW}" height="${h}" fill="${palette.rowAlt}" fill-opacity="0.65"/>`
      );
    }

    svgParts.push(
      `<line x1="0" y1="${curY + h}" x2="${totalW}" y2="${curY + h}" stroke="${palette.grid}" stroke-width="0.6"/>`
    );

    const rowParts =
      row.kind === 'project'
        ? renderProjectRow(row, curY, h, rowCtx)
        : renderTaskRow(row, curY, h, rowCtx);
    svgParts.push(...rowParts);

    curY += h;
  });

  // Linia verde Azi peste tot
  if (todayX !== null) {
    svgParts.push(
      `<line x1="${todayX}" y1="${hdrTop}" x2="${todayX}" y2="${totalH - footerH}" stroke="${palette.today}" stroke-width="1.8" stroke-dasharray="3,2"/>`,
      `<rect x="${todayX - 16}" y="${hdrTop + 2}" width="32" height="13" rx="3" fill="${palette.today}"/>`,
      `<text x="${todayX}" y="${hdrTop + 11.5}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#ffffff">AZI</text>`
    );
  }

  // Footer
  svgParts.push(
    `<line x1="0" y1="${totalH - footerH}" x2="${totalW}" y2="${totalH - footerH}" stroke="${palette.border}" stroke-width="1"/>`,
    `<text x="20" y="${totalH - 14}" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="${palette.muted}">Fundația Progress · CODE Kids Alumni Command Center · Generat automat din Timeline</text>`,
    pageLabel
      ? `<text x="${totalW - 20}" y="${totalH - 14}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="${palette.muted}">${esc(pageLabel)}</text>`
      : ''
  );

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">${svgParts.join(
    ''
  )}</svg>`;

  return { markup: svgMarkup, width: totalW, height: totalH };
}
