import { DEPARTMENTS, Person, Project, TaskItem } from './pmp-types';

export type GanttExportTheme = 'light' | 'dark';
export type GanttExportRange = 'auto' | '6m' | '12m' | '18m';

export interface GanttExportOptions {
  title: string;
  subtitle?: string;
  projects: Project[];
  tasks: TaskItem[];
  standaloneTasks: TaskItem[];
  personMap: Map<string, Person>;
  todayIso: string;
  theme: GanttExportTheme;
  range: GanttExportRange;
  includeTasks: boolean;
  format: 'pdf' | 'svg';
}

const MONTHS_SHORT = ['Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun', 'Iul', 'Aug', 'Sep', 'Oct', 'Noi', 'Dec'];

const DEPT_HEX: Record<string, string> = {
  Tehnic: '#0ea5e9',
  Comunicare: '#ec4899',
  Comunitati: '#10b981',
  'Coordonare Judeteana': '#f97316',
  Board: '#8b5cf6',
};

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function diffDays(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function addMonthsFirstDay(baseYear: number, baseMonthZero: number, offset: number): string {
  return new Date(Date.UTC(baseYear, baseMonthZero + offset, 1)).toISOString().slice(0, 10);
}

function monthLastDay(year: number, monthZero: number): string {
  return new Date(Date.UTC(year, monthZero + 1, 0)).toISOString().slice(0, 10);
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

interface ExportRow {
  kind: 'section' | 'project' | 'task';
  label: string;
  subLabel?: string;
  color: string;
  isCoreTeam?: boolean;
  progress?: number;
  startIso?: string | null;
  endIso?: string | null;
  prepStartIso?: string | null;
  overrunEndIso?: string | null;
  isMilestone?: boolean;
  isDone?: boolean;
  milestones?: { title: string; date: string; approved: boolean }[];
}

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

  // 1. Construim lista plată de rânduri
  const rows: ExportRow[] = [];
  const coreProjects = projects.filter((p) => p.is_core_team);
  const alumniProjects = projects.filter((p) => !p.is_core_team);

  const pushProjectGroup = (list: Project[], sectionTitle: string, isCoreSection: boolean) => {
    if (list.length === 0) return;
    rows.push({
      kind: 'section',
      label: `${sectionTitle} (${list.length})`,
      color: isCoreSection ? '#d97706' : palette.muted,
      isCoreTeam: isCoreSection,
    });

    for (const proj of list) {
      const projTasks = tasks.filter((t) => t.project_id === proj.id && !t.parent_task_id);
      const allProjTasks = tasks.filter((t) => t.project_id === proj.id);

      let earliestTaskStart: string | null = null;
      let latestTaskEnd: string | null = null;
      for (const t of allProjTasks) {
        const ts = t.start_date || t.deadline;
        const te = t.deadline || ts;
        if (ts && (!earliestTaskStart || ts < earliestTaskStart)) earliestTaskStart = ts;
        if (te && (!latestTaskEnd || te > latestTaskEnd)) latestTaskEnd = te;
      }

      const pStart = proj.start_date || proj.deadline || earliestTaskStart;
      const pEnd = proj.deadline || proj.start_date || latestTaskEnd;
      const prepStart =
        pStart && earliestTaskStart && earliestTaskStart < pStart ? earliestTaskStart : null;
      const overrunEnd =
        pEnd && latestTaskEnd && latestTaskEnd > pEnd ? latestTaskEnd : null;

      const owner = proj.owner_id ? personMap.get(proj.owner_id)?.full_name : null;
      const deptColor = proj.is_core_team
        ? '#f59e0b'
        : DEPT_HEX[proj.department] || '#64748b';

      rows.push({
        kind: 'project',
        label: `${proj.is_core_team ? '✦ ' : ''}${proj.title}`,
        subLabel: `${DEPARTMENTS[proj.department]?.label || proj.department}${
          owner ? ` · ${owner.split(' ')[0]}` : ''
        }`,
        color: deptColor,
        isCoreTeam: proj.is_core_team,
        progress: proj.progress,
        startIso: pStart,
        endIso: pEnd,
        prepStartIso: prepStart,
        overrunEndIso: overrunEnd,
        milestones: projTasks
          .filter((t) => t.type === 'milestone' && t.deadline)
          .map((m) => ({
            title: m.title,
            date: m.deadline!,
            approved: Boolean(m.is_milestone_approved),
          })),
      });

      if (includeTasks) {
        for (const t of projTasks) {
          const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
          rows.push({
            kind: 'task',
            label: t.title,
            subLabel: assignee ? assignee.split(' ')[0] : undefined,
            color: deptColor,
            startIso: t.start_date || t.deadline,
            endIso: t.deadline || t.start_date,
            isMilestone: t.type === 'milestone',
            isDone: t.status === 'done',
          });
        }
      }
    }
  };

  pushProjectGroup(coreProjects, '✦ Core Team Projects', true);
  pushProjectGroup(alumniProjects, '◎ Proiecte Departamente Alumni', false);

  if (includeTasks && standaloneTasks.length > 0) {
    rows.push({
      kind: 'section',
      label: `⚡ Task-uri Ad-hoc / Fără proiect (${standaloneTasks.length})`,
      color: palette.muted,
    });
    for (const t of standaloneTasks) {
      const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
      rows.push({
        kind: 'task',
        label: t.title,
        subLabel: assignee ? assignee.split(' ')[0] : undefined,
        color: DEPT_HEX[t.department] || '#64748b',
        startIso: t.start_date || t.deadline,
        endIso: t.deadline || t.start_date,
        isMilestone: t.type === 'milestone',
        isDone: t.status === 'done',
      });
    }
  }

  // 2. Calculăm intervalul de luni afișat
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

  // 3. Dimensiuni geometrice SVG
  const leftW = 290;
  const colW = months.length > 16 ? 68 : 96;
  const trackW = months.length * colW;
  const totalW = leftW + trackW + 24;
  const topBannerH = 74;
  const headerH = 44;

  const rowHeights = rows.map((r) => (r.kind === 'section' ? 26 : r.kind === 'project' ? 38 : 26));
  const bodyH = rowHeights.reduce((a, b) => a + b, 0);
  const footerH = 38;
  const totalH = topBannerH + headerH + Math.max(120, bodyH) + footerH;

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
        `CODE Kids Alumni · Fundația Progress · Interval ${months[0].label} ${months[0].year} – ${
          months[months.length - 1].label
        } ${months[months.length - 1].year}`
    )}</text>`,
    `<text x="${totalW - 20}" y="30" text-anchor="end" font-family="monospace" font-size="11" fill="${palette.muted}">Exportat: ${esc(
      todayIso
    )}</text>`
  );

  // Legendă compactă în colțul dreapta sus
  const legY = 50;
  svgParts.push(
    `<rect x="${totalW - 395}" y="${legY - 9}" width="18" height="9" rx="2" fill="url(#prepHatch)" stroke="${palette.prepStroke}" stroke-dasharray="2,2"/>`,
    `<text x="${totalW - 372}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Prep Shadow</text>`,
    `<rect x="${totalW - 295}" y="${legY - 9}" width="18" height="9" rx="2" fill="#0ea5e9" fill-opacity="0.75"/>`,
    `<text x="${totalW - 272}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Proiect activ</text>`,
    `<rect x="${totalW - 195}" y="${legY - 9}" width="18" height="9" rx="2" fill="#f59e0b" fill-opacity="0.75"/>`,
    `<text x="${totalW - 172}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Core Team</text>`,
    `<polygon points="${totalW - 95},${legY - 9} ${totalW - 90},${legY - 4} ${totalW - 95},${legY + 1} ${totalW - 100},${legY - 4}" fill="#f59e0b"/>`,
    `<text x="${totalW - 84}" y="${legY}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${palette.muted}">Milestone</text>`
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
    const isNewYear = m.month === 0 && idx > 0;
    const isCurrentMonth = todayIso >= m.startIso && todayIso <= m.endIso;

    svgParts.push(
      `<line x1="${x}" y1="${hdrTop}" x2="${x}" y2="${totalH - footerH}" stroke="${
        isNewYear ? palette.yearLine : palette.grid
      }" stroke-width="${isNewYear ? 1.6 : 1}" stroke-dasharray="${isNewYear ? '4,3' : ''}"/>`,
      `<text x="${x + colW / 2}" y="${hdrTop + 19}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="${
        isCurrentMonth ? '700' : '600'
      }" fill="${isCurrentMonth ? palette.today : palette.text}">${m.label}</text>`,
      `<text x="${x + colW / 2}" y="${hdrTop + 34}" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${
        isNewYear ? palette.yearLine : palette.muted
      }">${m.year}</text>`
    );
  });

  // Rânduri proiecte & task-uri
  let curY = hdrTop + headerH;

  rows.forEach((row, rIdx) => {
    const h = rowHeights[rIdx];

    if (row.kind === 'section') {
      svgParts.push(
        `<rect x="0" y="${curY}" width="${totalW}" height="${h}" fill="${
          row.isCoreTeam ? palette.sectionCoreBg : palette.sectionBg
        }"/>`,
        `<line x1="0" y1="${curY + h}" x2="${totalW}" y2="${curY + h}" stroke="${palette.grid}" stroke-width="1"/>`,
        `<text x="16" y="${curY + 17}" font-family="Inter, Arial, sans-serif" font-size="10.5" font-weight="700" fill="${row.color}">${esc(
          row.label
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

    // Text coloana stânga
    if (row.kind === 'project') {
      svgParts.push(
        `<circle cx="16" cy="${curY + 15}" r="3.5" fill="${row.color}"/>`,
        `<text x="26" y="${curY + 17}" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600" fill="${palette.text}">${esc(
          truncateText(row.label, 33)
        )}</text>`,
        `<text x="26" y="${curY + 30}" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="${palette.muted}">${esc(
          row.subLabel || ''
        )}</text>`,
        `<text x="${leftW - 12}" y="${curY + 22}" text-anchor="end" font-family="monospace" font-size="10" font-weight="600" fill="${palette.muted}">${
          row.progress ?? 0
        }%</text>`
      );

      // Prep Shadow Bar
      if (row.prepStartIso && row.startIso) {
        const px1 = dateToX(row.prepStartIso, 'start');
        const px2 = dateToX(row.startIso, 'start');
        const pw = Math.max(6, px2 - px1);
        svgParts.push(
          `<rect x="${px1}" y="${curY + 10}" width="${pw}" height="18" rx="4" fill="url(#prepHatch)" stroke="${palette.prepStroke}" stroke-width="1" stroke-dasharray="3,2"/>`
        );
        if (pw >= 38) {
          svgParts.push(
            `<text x="${px1 + 6}" y="${curY + 22}" font-family="Inter, Arial, sans-serif" font-size="9" font-weight="600" fill="${palette.muted}">PREP</text>`
          );
        }
      }

      // Solid Project Bar
      if (row.startIso && row.endIso) {
        const x1 = dateToX(row.startIso, 'start');
        const x2 = dateToX(row.endIso, 'end');
        const w = Math.max(12, x2 - x1);
        const progW = Math.max(0, (w * (row.progress ?? 0)) / 100);

        svgParts.push(
          `<rect x="${x1}" y="${curY + 8}" width="${w}" height="22" rx="5" fill="${row.color}" fill-opacity="0.22" stroke="${row.color}" stroke-width="1.2"/>`,
          progW > 0
            ? `<rect x="${x1}" y="${curY + 8}" width="${progW}" height="22" rx="5" fill="${row.color}" fill-opacity="0.62"/>`
            : ''
        );

        if (w >= 95) {
          svgParts.push(
            `<text x="${x1 + 8}" y="${curY + 22}" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="600" fill="${palette.text}">${esc(
              truncateText(row.label, Math.floor((w - 14) / 6))
            )}</text>`
          );
        } else {
          svgParts.push(
            `<text x="${x1 + w + 6}" y="${curY + 22}" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="500" fill="${palette.muted}">${esc(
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
        svgParts.push(
          `<rect x="${ox1}" y="${curY + 11}" width="${ow}" height="16" rx="3" fill="url(#overrunHatch)" stroke="#f43f5e" stroke-width="1" stroke-dasharray="2,2"/>`
        );
      }

      // Milestones
      (row.milestones || []).forEach((ms) => {
        const mx = dateToX(ms.date, 'start');
        const my = curY + 19;
        svgParts.push(
          `<polygon points="${mx},${my - 6} ${mx + 6},${my} ${mx},${my + 6} ${mx - 6},${my}" fill="${
            ms.approved ? '#10b981' : '#f59e0b'
          }" stroke="${palette.bg}" stroke-width="1.2"/>`
        );
      });
    } else {
      // Task row
      svgParts.push(
        `<text x="32" y="${curY + 16}" font-family="Inter, Arial, sans-serif" font-size="10" fill="${
          row.isDone ? palette.muted : palette.text
        }" text-decoration="${row.isDone ? 'line-through' : 'none'}">└ ${esc(
          truncateText(row.label, 34)
        )}</text>`,
        row.subLabel
          ? `<text x="${leftW - 12}" y="${curY + 16}" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="${palette.muted}">${esc(
              row.subLabel
            )}</text>`
          : ''
      );

      if (row.startIso && row.endIso) {
        const tx1 = dateToX(row.startIso, 'start');
        const tx2 = dateToX(row.endIso, 'end');
        const tw = Math.max(8, tx2 - tx1);
        svgParts.push(
          `<rect x="${tx1}" y="${curY + 7}" width="${tw}" height="12" rx="3" fill="${
            row.isMilestone ? '#f59e0b' : row.color
          }" fill-opacity="${row.isDone ? '0.2' : '0.45'}"/>`,
          `<text x="${tx1 + tw + 5}" y="${curY + 16}" font-family="Inter, Arial, sans-serif" font-size="9" fill="${palette.muted}">${esc(
            truncateText(row.label, 26)
          )}</text>`
        );
      }
    }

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
    `<text x="20" y="${totalH - 14}" font-family="Inter, Arial, sans-serif" font-size="9.5" fill="${palette.muted}">Fundația Progress · CODE Kids Alumni Command Center · Generat automat din Timeline</text>`
  );

  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">${svgParts.join(
    ''
  )}</svg>`;

  if (format === 'svg') {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Timeline_CODEKids_${todayIso}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

  // PDF vectorial prin fereastră de print dedicată (Save as PDF curat, fără bug-uri oklch)
  const printWin = window.open('', '_blank', 'width=1280,height=820');
  if (!printWin) {
    alert('Permite pop-up-urile în browser ca să se deschidă fereastra de export PDF.');
    return;
  }

  printWin.document.open();
  printWin.document.write(`<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)} — Timeline PDF</title>
  <style>
    @page { size: A3 landscape; margin: 8mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${palette.bg};
      color: ${palette.text};
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 18px;
      background: #111318;
      color: #f4f4f5;
      border-bottom: 1px solid #27272a;
      font-size: 13px;
    }
    .toolbar button {
      background: #10b981;
      color: #052e16;
      border: 0;
      border-radius: 8px;
      padding: 7px 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .sheet {
      padding: 16px;
      overflow-x: auto;
    }
    .sheet svg {
      display: block;
      width: 100%;
      height: auto;
      max-width: 100%;
    }
    @media print {
      .toolbar { display: none !important; }
      .sheet { padding: 0; overflow: visible; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>📄 <strong>${esc(title)}</strong> — Alege „Save as PDF” &amp; Landscape în dialogul de print</span>
    <button onclick="window.print()">🖨️ Salvează PDF</button>
  </div>
  <div class="sheet">${svgMarkup}</div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => window.print(), 250);
    });
  </script>
</body>
</html>`);
  printWin.document.close();
}