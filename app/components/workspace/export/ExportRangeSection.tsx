'use client';

// Intervalul exportat: presetări + „de la – până la”.

import type { ExportOptions } from '../../../hooks/useExportOptions';
import { addDays } from '../../../lib/date-utils';
import { MAX_MONTH_COLUMNS, pickScale } from '../../../lib/gantt-export/timeline';
import type { ExportDateRange } from '../../../lib/gantt-export/types';

const PRESETS = [
  { label: '1 săptămână', days: 7 },
  { label: '1 lună', months: 1 },
  { label: '3 luni', months: 3 },
  { label: '6 luni', months: 6 },
  { label: '12 luni', months: 12 },
  { label: '24 luni', months: 24 },
  { label: '36 luni', months: 36 },
] as const;

const SCALE_LABEL = { day: 'zile', week: 'săptămâni', month: 'luni' } as const;
const FIELD = 'w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200';

function presetEnd(todayIso: string, preset: (typeof PRESETS)[number]): string {
  if ('days' in preset) return addDays(todayIso, preset.days - 1);
  const [y, m, d] = todayIso.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1 + preset.months, d)).toISOString().slice(0, 10);
  return addDays(next, -1);
}

export function ExportRangeSection({
  options,
  todayIso,
  range,
}: {
  options: ExportOptions;
  todayIso: string;
  range: ExportDateRange | null;
}) {
  const { rangeMode, setRangeMode, rangeFrom, setRangeFrom, rangeTo, setRangeTo } = options;

  const monthsSpan = range
    ? (Number(range.to.slice(0, 4)) - Number(range.from.slice(0, 4))) * 12 +
      Number(range.to.slice(5, 7)) -
      Number(range.from.slice(5, 7)) +
      1
    : 0;

  return (
    <section className="space-y-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Interval</h3>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setRangeMode('auto')}
          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
            rangeMode === 'auto' ? 'bg-emerald-500 text-zinc-950' : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
          }`}
        >
          Auto (tot roadmap-ul)
        </button>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setRangeMode('custom');
              setRangeFrom(todayIso);
              setRangeTo(presetEnd(todayIso, preset));
            }}
            className="rounded-lg bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.1]"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1 text-[11px] text-zinc-400">
          <span>De la</span>
          <input
            type="date"
            value={rangeFrom}
            onChange={(e) => {
              setRangeFrom(e.target.value);
              setRangeMode('custom');
            }}
            className={FIELD}
          />
        </label>
        <label className="space-y-1 text-[11px] text-zinc-400">
          <span>Până la</span>
          <input
            type="date"
            value={rangeTo}
            onChange={(e) => {
              setRangeTo(e.target.value);
              setRangeMode('custom');
            }}
            className={FIELD}
          />
        </label>
      </div>

      {rangeMode === 'custom' && !range && (
        <p className="text-[11px] text-amber-300">Alege un interval valid (data de final după start).</p>
      )}
      {range && (
        <p className="text-[11px] text-zinc-500">
          Scară: {SCALE_LABEL[pickScale(range)]}
          {pickScale(range) !== 'day' && ' (intervalul se rotunjește la capete)'}.
          {monthsSpan > MAX_MONTH_COLUMNS && (
            <span className="text-amber-300">
              {' '}
              Se afișează doar primele {MAX_MONTH_COLUMNS} de luni.
            </span>
          )}
        </p>
      )}
    </section>
  );
}
