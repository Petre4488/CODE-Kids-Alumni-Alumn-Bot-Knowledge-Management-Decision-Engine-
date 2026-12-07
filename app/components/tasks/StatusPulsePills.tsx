'use client';

import { DEPARTMENTS, DepartmentKey } from '../../lib/pmp-types';
import type { countByPulse, PulseFilter } from '../../lib/task-grouping';

interface StatusPulsePillsProps {
  pulseCounts: ReturnType<typeof countByPulse>;
  pulseFilter: PulseFilter;
  setPulseFilter: (filter: PulseFilter) => void;
  deptFilter: string;
  setDeptFilter: (dept: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export function StatusPulsePills({
  pulseCounts,
  pulseFilter,
  setPulseFilter,
  deptFilter,
  setDeptFilter,
  searchQuery,
  setSearchQuery,
}: StatusPulsePillsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'active', label: 'Toate active', count: pulseCounts.active },
          { id: 'today', label: 'Azi', count: pulseCounts.today },
          {
            id: 'overdue',
            label: 'Întârziate',
            count: pulseCounts.overdue,
            danger: pulseCounts.overdue > 0,
          },
          { id: 'mine', label: 'Ale mele', count: pulseCounts.mine },
          {
            id: 'pm_sync',
            label: '💬 Vlad (PM)',
            count: pulseCounts.pmSync,
            violet: pulseCounts.pmSync > 0,
          },
          {
            id: 'standalone',
            label: '⚡ Fără proiect',
            count: pulseCounts.standalone,
          },
          { id: 'done', label: 'Finalizate', count: pulseCounts.done },
        ].map((pill) => {
          const active = pulseFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setPulseFilter(pill.id as PulseFilter)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-medium transition ${
                active
                  ? 'bg-white/[0.11] text-white'
                  : 'bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`rounded px-1.5 py-0.2 font-mono text-[10px] ${
                  pill.danger
                    ? 'bg-rose-500/20 text-rose-300'
                    : pill.violet
                      ? 'bg-violet-500/20 text-violet-300'
                      : 'bg-white/[0.06] text-zinc-400'
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl border border-white/[0.07] bg-[#15171D] px-2.5 py-1.5 text-zinc-300 focus:outline-none"
        >
          <option value="">Toate dept.</option>
          {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
            <option key={k} value={k}>
              {DEPARTMENTS[k].label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtrează..."
          className="w-36 rounded-xl border border-white/[0.07] bg-[#15171D] px-3 py-1.5 text-zinc-100 placeholder-zinc-600 focus:outline-none"
        />
      </div>
    </div>
  );
}
