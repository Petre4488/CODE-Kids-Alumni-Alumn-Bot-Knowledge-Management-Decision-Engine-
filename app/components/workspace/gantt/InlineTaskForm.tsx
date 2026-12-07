'use client';

import type { Project } from '../../../lib/pmp-types';
import { AlumniSearchPicker } from '../../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../../controls/CalendarRangePicker';
import type { GanttContext } from './types';

/** Formularul „+ Task” de sub un proiect. */
export function InlineTaskForm({ gantt, project: proj }: { gantt: GanttContext; project: Project }) {
  const { people, tasks, onRefresh, forms } = gantt;
  const {
    inlineTaskTitle,
    setInlineTaskTitle,
    inlineTaskType,
    setInlineTaskType,
    inlineAssigneeId,
    setInlineAssigneeId,
    inlineStart,
    setInlineStart,
    inlineEnd,
    setInlineEnd,
    setInlineProjectId,
    handleCreateInlineTask,
  } = forms;

  return (
    <form
      onSubmit={(e) => handleCreateInlineTask(e, proj)}
      className="sticky left-0 z-20 grid max-w-5xl gap-2 border-t border-white/[0.06] bg-[#14161C] px-8 py-2.5 text-xs sm:grid-cols-[105px_1fr_185px_185px_auto]"
    >
      <select
        value={inlineTaskType}
        onChange={(e) =>
          setInlineTaskType(e.target.value as 'task' | 'milestone')
        }
        className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2 py-1 text-zinc-200"
      >
        <option value="task">Task</option>
        <option value="milestone">Milestone</option>
      </select>
      <input
        type="text"
        autoFocus
        required
        value={inlineTaskTitle}
        onChange={(e) => setInlineTaskTitle(e.target.value)}
        placeholder={`Task sau Prep Task în ${proj.title}...`}
        className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1 text-zinc-100 focus:outline-none"
      />
      <AlumniSearchPicker
        people={people}
        tasks={tasks}
        value={inlineAssigneeId}
        onChange={setInlineAssigneeId}
        onPersonCreated={onRefresh}
        placeholder="Responsabil..."
      />
      <CalendarRangePicker
        startDate={inlineStart}
        endDate={inlineEnd}
        onChange={(s, e) => {
          setInlineStart(s);
          setInlineEnd(e);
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
          onClick={() => setInlineProjectId(null)}
          className="rounded-lg px-2 py-1 text-zinc-500 hover:text-zinc-200"
        >
          ✕
        </button>
      </div>
    </form>
  );
}
