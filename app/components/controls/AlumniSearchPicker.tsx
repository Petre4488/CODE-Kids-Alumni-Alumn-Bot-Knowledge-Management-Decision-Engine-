'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { DEPARTMENTS, Person, TaskItem } from '../../lib/pmp-types';
import { isCorePetre, isCoreVlad, normText } from '../../lib/people-utils';

/* =========================================================================
   1. SEARCHABLE ALUMNI PICKER (CU ICONIȚE SPECIALE PETRE & VLAD)
   ========================================================================= */
interface AlumniSearchPickerProps {
  people: Person[];
  tasks?: TaskItem[];
  value: string | null;
  onChange: (personId: string | null) => void;
  onPersonCreated?: () => Promise<void>;
  placeholder?: string;
}

export function AlumniSearchPicker({
  people,
  tasks = [],
  value,
  onChange,
  onPersonCreated,
  placeholder = 'Caută alumn după nume, rol, departament...',
}: AlumniSearchPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creatingCore, setCreatingCore] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const loadByPerson = useMemo(() => {
    const map = new Map<string, { count: number; hours: number }>();
    for (const t of tasks) {
      if (!t.assignee_id || t.status === 'done') continue;
      const cur = map.get(t.assignee_id) || { count: 0, hours: 0 };
      cur.count += 1;
      cur.hours += Number(t.estimated_hours || 0);
      map.set(t.assignee_id, cur);
    }
    return map;
  }, [tasks]);

  const selectedPerson = useMemo(
    () => people.find((p) => p.id === value) || null,
    [people, value]
  );

  const petreRecord = useMemo(
    () => people.find((p) => isCorePetre(p)) || null,
    [people]
  );

  const vladRecord = useMemo(
    () => people.find((p) => isCoreVlad(p)) || null,
    [people]
  );

  async function selectCorePerson(
    existing: Person | null,
    fallbackName: string,
    fallbackRole: string
  ) {
    if (existing) {
      onChange(existing.id);
      setOpen(false);
      setQuery('');
      return;
    }
    if (creatingCore) return;
    setCreatingCore(true);
    try {
      const res = await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ensure_core_person',
          full_name: fallbackName,
          role: fallbackRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.person?.id) {
        await onPersonCreated?.();
        onChange(data.person.id);
        setOpen(false);
        setQuery('');
      }
    } finally {
      setCreatingCore(false);
    }
  }

  const filtered = useMemo(() => {
    const q = normText(query);
    const list = !q
      ? people
      : people.filter(
          (p) =>
            normText(p.full_name).includes(q) ||
            normText(p.role).includes(q) ||
            normText(p.department).includes(q) ||
            normText(p.location || '').includes(q)
        );

    // Punem Cîrceag Petre și Brinzan Vlad primii în listă
    const sorted = [...list].sort((a, b) => {
      const aRank = isCorePetre(a) ? 0 : isCoreVlad(a) ? 1 : 2;
      const bRank = isCorePetre(b) ? 0 : isCoreVlad(b) ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return a.full_name.localeCompare(b.full_name);
    });

    return sorted.slice(0, 45);
  }, [people, query]);

  const selectedIsPetre = selectedPerson ? isCorePetre(selectedPerson) : false;
  const selectedIsVlad = selectedPerson ? isCoreVlad(selectedPerson) : false;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition ${
          selectedIsPetre
            ? 'border-emerald-500/40 bg-emerald-500/[0.08] text-emerald-100'
            : selectedIsVlad
              ? 'border-sky-500/40 bg-sky-500/[0.08] text-sky-100'
              : 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-zinc-500'
        }`}
      >
        {selectedPerson ? (
          <div className="flex min-w-0 items-center gap-2">
            {selectedIsPetre ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/25 text-[11px] text-emerald-300 ring-1 ring-emerald-400/50">
                ⚡
              </span>
            ) : selectedIsVlad ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/25 text-[11px] text-sky-300 ring-1 ring-sky-400/50">
                🛡️
              </span>
            ) : (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 font-mono text-[10px] font-bold text-zinc-300">
                {selectedPerson.full_name.charAt(0)}
              </span>
            )}
            <span className="truncate font-medium">
              {selectedIsPetre
                ? 'Cîrceag Petre (Eu)'
                : selectedIsVlad
                  ? 'Brinzan Vlad'
                  : selectedPerson.full_name}
            </span>
            <span
              className={`truncate text-[10px] ${
                selectedIsPetre
                  ? 'text-emerald-300/80'
                  : selectedIsVlad
                    ? 'text-sky-300/80'
                    : 'text-zinc-400'
              }`}
            >
              ({selectedPerson.role})
            </span>
          </div>
        ) : (
          <span className="text-zinc-500">Nealocat (click pentru căutare)</span>
        )}
        <span className="text-[10px] text-zinc-500">▾</span>
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-80 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
          <div className="border-b border-zinc-800 p-2">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />

            {/* QUICK-SELECT CORE: CÎRCEAG PETRE & BRINZAN VLAD */}
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={creatingCore}
                onClick={() =>
                  selectCorePerson(petreRecord, 'Cîrceag Petre', 'Manager')
                }
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                  petreRecord && value === petreRecord.id
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300 hover:bg-emerald-500/15'
                }`}
              >
                <span>⚡</span>
                <span>Petre (Eu)</span>
              </button>

              <button
                type="button"
                disabled={creatingCore}
                onClick={() =>
                  selectCorePerson(vladRecord, 'Brinzan Vlad', 'Monitorizare')
                }
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                  vladRecord && value === vladRecord.id
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                    : 'border-sky-500/25 bg-sky-500/[0.06] text-sky-300 hover:bg-sky-500/15'
                }`}
              >
                <span>🛡️</span>
                <span>Vlad (Monit.)</span>
              </button>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-800"
            >
              — Nealocat
            </button>

            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-500">
                Niciun alumn găsit pentru „{query}”.
              </p>
            ) : (
              filtered.map((p) => {
                const dept = DEPARTMENTS[p.department] || DEPARTMENTS.Comunitati;
                const load = loadByPerson.get(p.id);
                const isSelected = p.id === value;
                const rowIsPetre = isCorePetre(p);
                const rowIsVlad = isCoreVlad(p);

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onChange(p.id);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      isSelected
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : rowIsPetre
                          ? 'bg-emerald-500/[0.05] text-emerald-100 hover:bg-emerald-500/15'
                          : rowIsVlad
                            ? 'bg-sky-500/[0.05] text-sky-100 hover:bg-sky-500/15'
                            : 'text-zinc-200 hover:bg-zinc-800'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {rowIsPetre && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] text-emerald-300">
                          ⚡
                        </span>
                      )}
                      {rowIsVlad && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[11px] text-sky-300">
                          🛡️
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.full_name}</div>
                        <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                          <span
                            className={
                              rowIsPetre
                                ? 'font-semibold text-emerald-300'
                                : rowIsVlad
                                  ? 'font-semibold text-sky-300'
                                  : ''
                            }
                          >
                            {p.role}
                          </span>
                          <span>·</span>
                          <span className={dept.badgeText}>{dept.label}</span>
                          {p.location && <span>· {p.location}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 font-mono text-[10px]">
                      {load ? (
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            load.hours >= 12
                              ? 'bg-rose-500/20 text-rose-300'
                              : load.hours >= 6
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {load.count}t · {load.hours}h
                        </span>
                      ) : (
                        <span className="text-zinc-600">0t</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
