'use client';

import type { NewProjectFormState } from '../../hooks/useNewProjectForm';
import { DEPARTMENTS, DepartmentKey, Person, TaskItem } from '../../lib/pmp-types';
import { AlumniSearchPicker } from '../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../controls/CalendarRangePicker';

interface NewProjectFormProps {
  form: NewProjectFormState;
  people: Person[];
  tasks: TaskItem[];
  onRefresh: () => Promise<void>;
}

export function NewProjectForm({ form, people, tasks, onRefresh }: NewProjectFormProps) {
  const {
    projTitle,
    setProjTitle,
    projDept,
    setProjDept,
    projOwnerId,
    setProjOwnerId,
    projStart,
    setProjStart,
    projDeadline,
    setProjDeadline,
    projIsCoreTeam,
    setProjIsCoreTeam,
    handleCreateProject,
  } = form;

  return (
    <form
      onSubmit={handleCreateProject}
      className="grid gap-3 border-b border-white/[0.06] bg-[#15171D] px-5 py-3.5 text-xs sm:grid-cols-6"
    >
      <div className="sm:col-span-2">
        <label className="mb-1 block text-[11px] text-zinc-400">Nume Proiect</label>
        <input
          type="text"
          autoFocus
          required
          value={projTitle}
          onChange={(e) => setProjTitle(e.target.value)}
          placeholder="ex: Tabăra Alumni Vară 2027"
          className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-3 py-1.5 text-zinc-100 focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Departament</label>
        <select
          value={projDept}
          onChange={(e) => setProjDept(e.target.value as DepartmentKey)}
          className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
        >
          {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
            <option key={k} value={k}>
              {DEPARTMENTS[k].label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Responsabil</label>
        <AlumniSearchPicker
          people={people}
          tasks={tasks}
          value={projOwnerId}
          onChange={setProjOwnerId}
          onPersonCreated={onRefresh}
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] text-zinc-400">Interval oficial</label>
        <CalendarRangePicker
          startDate={projStart}
          endDate={projDeadline}
          onChange={(s, e) => {
            setProjStart(s);
            setProjDeadline(e);
          }}
          alignRight
        />
      </div>
      <div className="flex items-end justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-1.5 pb-1.5 text-amber-300">
          <input
            type="checkbox"
            checked={projIsCoreTeam}
            onChange={(e) => setProjIsCoreTeam(e.target.checked)}
            className="accent-amber-500"
          />
          <span>✦ Core Team</span>
        </label>
        <button
          type="submit"
          className="rounded-lg bg-zinc-100 px-3.5 py-1.5 font-medium text-zinc-900 hover:bg-white"
        >
          Creează
        </button>
      </div>
    </form>
  );
}
