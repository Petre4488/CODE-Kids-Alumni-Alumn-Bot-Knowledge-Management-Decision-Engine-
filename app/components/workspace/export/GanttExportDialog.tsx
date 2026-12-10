'use client';

// Dialogul de export Gantt: alegi intervalul și conținutul, apoi descarci PDF-ul sau SVG-ul.

import { useMemo, useState } from 'react';
import { exportGanttDocument } from '../../../lib/gantt-export/export';
import { buildSelectedRows, countRows } from '../../../lib/gantt-export/selection';
import { getExportPalette } from '../../../lib/gantt-export/svg';
import type { ExportDateRange, GanttPageMode } from '../../../lib/gantt-export/types';
import { DEPARTMENTS } from '../../../lib/pmp-types';
import { ALL_DEPARTMENTS } from '../../../hooks/useExportOptions';
import type { ExportPopoverProps } from '../ExportPopover';
import { ExportRangeSection } from './ExportRangeSection';
import { ExportScopeSection } from './ExportScopeSection';
import { syncExportWithScreen } from './sync-with-screen';

const PAGE_OPTIONS: { id: GanttPageMode; label: string }[] = [
  { id: 'single', label: 'O singură pagină lungă' },
  { id: 'a3', label: 'Pagini A3 landscape' },
  { id: 'a4', label: 'Pagini A4 landscape' },
];

export function GanttExportDialog({
  options,
  filters,
  projects,
  tasks,
  personMap,
  todayIso,
  selectedDepartment,
  onlyCoreTeamFromNav,
}: ExportPopoverProps & { todayIso: string }) {
  const {
    setExportOpen,
    exportTheme,
    setExportTheme,
    pageMode,
    setPageMode,
    rangeMode,
    rangeFrom,
    rangeTo,
    departments,
    excludedProjectIds,
    taskScope,
    includeStandalone,
  } = options;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const range: ExportDateRange | null =
    rangeMode === 'custom' && rangeFrom && rangeTo && rangeFrom <= rangeTo
      ? { from: rangeFrom, to: rangeTo }
      : null;
  const rangeInvalid = rangeMode === 'custom' && !range;

  const rows = useMemo(
    () =>
      buildSelectedRows({
        projects,
        tasks,
        personMap,
        selection: { departments, excludedProjectIds, taskScope, includeStandalone },
        range,
        mutedColor: getExportPalette(exportTheme).muted,
      }),
    // `range` e derivat din rangeMode/rangeFrom/rangeTo
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, tasks, personMap, departments, excludedProjectIds, taskScope, includeStandalone, rangeMode, rangeFrom, rangeTo, exportTheme]
  );
  const counts = countRows(rows);

  const title =
    departments.length < ALL_DEPARTMENTS.length
      ? `Timeline ${departments.map((d) => DEPARTMENTS[d].label).join(', ') || '—'}`
      : onlyCoreTeamFromNav || filters.scopeFilter === 'core_team'
        ? 'Timeline Core Team'
        : 'Master Timeline · Proiecte CODE Kids Alumni';

  async function handleExport(format: 'pdf' | 'svg') {
    setBusy(true);
    setError('');
    try {
      await exportGanttDocument({
        title,
        rows,
        todayIso,
        theme: exportTheme,
        range,
        format,
        page: pageMode,
      });
      setExportOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Exportul a eșuat.');
    } finally {
      setBusy(false);
    }
  }

  const canExport = !busy && !rangeInvalid && rows.length > 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Export Gantt">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#171920] p-5 text-xs shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Export Gantt</h2>
          <button type="button" onClick={() => setExportOpen(false)} className="text-zinc-500 hover:text-zinc-200" aria-label="Închide">
            ✕
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-5">
            <ExportRangeSection options={options} todayIso={todayIso} range={range} />

            <section className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Document</h3>
              <select
                value={pageMode}
                onChange={(e) => setPageMode(e.target.value as GanttPageMode)}
                className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
              >
                {PAGE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
                {(['light', 'dark'] as const).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => setExportTheme(theme)}
                    className={`rounded py-1 font-medium ${
                      exportTheme === theme ? (theme === 'light' ? 'bg-white text-zinc-900' : 'bg-white/[0.15] text-white') : 'text-zinc-400'
                    }`}
                  >
                    {theme === 'light' ? '☀️ Print alb' : '🌙 Dark'}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <ExportScopeSection
            options={options}
            projects={projects}
            onSyncWithScreen={() => syncExportWithScreen({ options, filters, projects, selectedDepartment, todayIso })}
          />
        </div>

        <div className="mt-5 space-y-2 border-t border-white/[0.06] pt-4">
          <p className={rows.length === 0 ? 'text-amber-300' : 'text-zinc-400'}>
            {rows.length === 0
              ? 'Nimic de exportat cu selecția curentă.'
              : `${counts.projects} proiecte · ${counts.tasks} task-uri`}
          </p>
          {error && <p className="text-rose-300">⚠️ {error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={!canExport}
              onClick={() => handleExport('svg')}
              className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/[0.1] disabled:opacity-40"
            >
              ⬇ SVG
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={() => handleExport('pdf')}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              {busy ? 'Generez…' : '📄 Descarcă PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
