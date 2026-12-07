'use client';

import { DEPARTMENTS, DepartmentKey, TaskItem } from '../../../lib/pmp-types';
import { AlumniSearchPicker } from '../../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../../controls/CalendarRangePicker';
import { TaskRows } from './TaskRows';
import type { GanttContext } from './types';

interface AdhocSectionProps {
  gantt: GanttContext;
  standaloneTasks: TaskItem[];
  standaloneExpanded: boolean;
  setStandaloneExpanded: React.Dispatch<React.SetStateAction<boolean>>;
}

/** Banda „Task-uri Ad-hoc” (fără proiect) din Timeline. */
export function AdhocSection({
  gantt,
  standaloneTasks,
  standaloneExpanded,
  setStandaloneExpanded,
}: AdhocSectionProps) {
  const { people, tasks, onRefresh, forms } = gantt;
  const {
    inlineAdhocOpen,
    setInlineAdhocOpen,
    adhocTitle,
    setAdhocTitle,
    adhocDept,
    setAdhocDept,
    adhocAssigneeId,
    setAdhocAssigneeId,
    adhocStart,
    setAdhocStart,
    adhocEnd,
    setAdhocEnd,
    handleCreateAdhocTask,
  } = forms;

  return (
    <div className="border-t border-white/[0.06]">
      <div className="bg-white/[0.02] text-[11px]">
        <div className="sticky left-0 z-20 flex w-[310px] items-center justify-between px-5 py-2">
          <button
            type="button"
            onClick={() => setStandaloneExpanded((e) => !e)}
            className="flex items-center gap-2 font-medium text-zinc-300 hover:text-white"
          >
            <span className="text-zinc-500">{standaloneExpanded ? '▾' : '▸'}</span>
            <span>⚡ Task-uri Ad-hoc ({standaloneTasks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInlineAdhocOpen((o) => !o);
              setStandaloneExpanded(true);
            }}
            className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
          >
            + Ad-hoc
          </button>
        </div>
      </div>

      {inlineAdhocOpen && (
        <form
          onSubmit={handleCreateAdhocTask}
          className="sticky left-0 z-20 grid max-w-5xl gap-2 border-t border-white/[0.05] bg-[#14161C] px-8 py-2.5 text-xs sm:grid-cols-[1fr_150px_185px_185px_auto]"
        >
          <input
            type="text"
            autoFocus
            required
            value={adhocTitle}
            onChange={(e) => setAdhocTitle(e.target.value)}
            placeholder="Task rapid fără proiect (ex: Sunat partener, verificat formular)..."
            className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1 text-zinc-100 focus:outline-none"
          />
          <select
            value={adhocDept}
            onChange={(e) => setAdhocDept(e.target.value as DepartmentKey)}
            className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2 py-1 text-zinc-200"
          >
            {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
              <option key={k} value={k}>
                {DEPARTMENTS[k].label}
              </option>
            ))}
          </select>
          <AlumniSearchPicker
            people={people}
            tasks={tasks}
            value={adhocAssigneeId}
            onChange={setAdhocAssigneeId}
            onPersonCreated={onRefresh}
            placeholder="Responsabil..."
          />
          <CalendarRangePicker
            startDate={adhocStart}
            endDate={adhocEnd}
            onChange={(s, e) => {
              setAdhocStart(s);
              setAdhocEnd(e);
            }}
            alignRight
          />
          <div className="flex gap-1">
            <button
              type="submit"
              className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white"
            >
              Adaugă
            </button>
            <button
              type="button"
              onClick={() => setInlineAdhocOpen(false)}
              className="rounded-lg px-2 py-1 text-zinc-500 hover:text-zinc-200"
            >
              ✕
            </button>
          </div>
        </form>
      )}

      {standaloneExpanded &&
        (standaloneTasks.length === 0 ? (
          <div className="sticky left-0 w-fit px-8 py-4 text-[11px] text-zinc-600">
            Niciun task fără proiect în acest filtru. Poți crea unul rapid cu{' '}
            <strong>+ Ad-hoc</strong>.
          </div>
        ) : (
          standaloneTasks.map((t) => <TaskRows key={t.id} gantt={gantt} task={t} showDeptDot />)
        ))}
    </div>
  );
}
