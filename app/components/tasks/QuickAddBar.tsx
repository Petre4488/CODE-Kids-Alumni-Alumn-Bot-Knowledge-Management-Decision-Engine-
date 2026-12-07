'use client';

import { useState } from 'react';
import { postPmp } from '../../lib/pmp-client';
import { DEPARTMENTS, DepartmentKey, Person, PriorityKey, Project, TaskItem } from '../../lib/pmp-types';
import { parseQuickTask } from '../../lib/quick-add';
import { AlumniSearchPicker } from '../controls/AlumniSearchPicker';
import { CalendarRangePicker } from '../controls/CalendarRangePicker';

interface QuickAddBarProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  todayIso: string;
  tomorrowIso: string;
  onRefresh: () => Promise<void>;
}

export function QuickAddBar({
  people,
  projects,
  tasks,
  todayIso,
  tomorrowIso,
  onRefresh,
}: QuickAddBarProps) {
  // Proiectul este opțional - implicit task independent
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDept, setQuickDept] = useState<DepartmentKey>('Board');
  const [quickProjectId, setQuickProjectId] = useState<string>('');
  const [quickAssigneeId, setQuickAssigneeId] = useState<string | null>(null);
  const [quickStart, setQuickStart] = useState<string | null>(null);
  const [quickEnd, setQuickEnd] = useState<string | null>(null);
  const [quickPriority, setQuickPriority] = useState<PriorityKey>('medium');
  const [quickPmSync, setQuickPmSync] = useState(false);
  const [creating, setCreating] = useState(false);

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim() || creating) return;

    const parsed = parseQuickTask(
      quickTitle,
      {
        priority: quickPriority,
        start: quickStart,
        end: quickEnd,
        assigneeId: quickAssigneeId,
        pmSync: quickPmSync,
      },
      { people, todayIso, tomorrowIso }
    );

    setCreating(true);
    try {
      await postPmp('create_task', {
        title: parsed.title,
        type: 'task',
        project_id: quickProjectId || null,
        department: quickDept,
        assignee_id: parsed.assigneeId,
        priority: parsed.priority,
        start_date: parsed.start,
        deadline: parsed.end,
        is_my_task: true,
        needs_pm_sync: parsed.pmSync,
      });
      setQuickTitle('');
      setQuickStart(null);
      setQuickEnd(null);
      setQuickPmSync(false);
      await onRefresh();
    } finally {
      setCreating(false);
    }
  }

  return (
    <form
      onSubmit={handleQuickCreate}
      className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#15171D] p-3.5 text-xs"
    >
      <div className="flex items-center gap-2">
        <span className="text-sm text-zinc-500">+</span>
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Adaugă un task rapid (ex: Sunat coordonatorii @Petre !high maine)..."
          className="flex-1 bg-transparent text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim() || creating}
          className="rounded-xl bg-zinc-100 px-3.5 py-1.5 font-medium text-zinc-900 transition hover:bg-white disabled:opacity-40"
        >
          {creating ? 'Salvez...' : 'Adaugă'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.05] pt-2.5 text-[11px]">
        <select
          value={quickDept}
          onChange={(e) => setQuickDept(e.target.value as DepartmentKey)}
          className="rounded-lg border border-white/[0.07] bg-[#0F1014] px-2 py-1 text-zinc-300"
        >
          {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
            <option key={k} value={k}>
              {DEPARTMENTS[k].label}
            </option>
          ))}
        </select>

        <select
          value={quickProjectId}
          onChange={(e) => setQuickProjectId(e.target.value)}
          className="max-w-[180px] rounded-lg border border-white/[0.07] bg-[#0F1014] px-2 py-1 text-zinc-300"
        >
          <option value="">⚡ Fără proiect (Ad-hoc)</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              📁 {p.title}
            </option>
          ))}
        </select>

        <div className="w-44">
          <AlumniSearchPicker
            people={people}
            tasks={tasks}
            value={quickAssigneeId}
            onChange={setQuickAssigneeId}
            onPersonCreated={onRefresh}
            placeholder="Responsabil..."
          />
        </div>

        <div className="w-40">
          <CalendarRangePicker
            startDate={quickStart}
            endDate={quickEnd}
            onChange={(s, e) => {
              setQuickStart(s);
              setQuickEnd(e);
            }}
          />
        </div>

        <select
          value={quickPriority}
          onChange={(e) => setQuickPriority(e.target.value as PriorityKey)}
          className="rounded-lg border border-white/[0.07] bg-[#0F1014] px-2 py-1 text-zinc-300"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>

        <button
          type="button"
          onClick={() => setQuickPmSync((v) => !v)}
          className={`rounded-lg border px-2 py-1 font-medium transition ${
            quickPmSync
              ? 'border-violet-400/40 bg-violet-500/20 text-violet-200'
              : 'border-white/[0.07] bg-[#0F1014] text-zinc-500 hover:text-zinc-300'
          }`}
        >
          💬 Vlad PM
        </button>
      </div>
    </form>
  );
}
