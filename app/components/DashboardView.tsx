'use client';

import { useEffect, useState } from 'react';
import { DepartmentKey, Person, PostItNote, Project, TaskItem } from '../lib/pmp-types';
import { AttentionPanel } from './dashboard/AttentionPanel';
import type { DateBounds } from './dashboard/constants';
import { DepartmentPulse } from './dashboard/DepartmentPulse';
import { FocusPanel } from './dashboard/FocusPanel';
import { PostItBoard } from './dashboard/PostItBoard';

interface DashboardViewProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  postItNotes: PostItNote[];
  onRefresh: () => Promise<void>;
  onAskAiStatus: (prompt: string) => void;
  onOpenTaskModal: (task: TaskItem) => void;
  onSelectDepartment?: (dept: DepartmentKey) => void;
}

export function DashboardView({
  people,
  projects,
  tasks,
  postItNotes,
  onRefresh,
  onAskAiStatus,
  onOpenTaskModal,
  onSelectDepartment,
}: DashboardViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dateBounds, setDateBounds] = useState<DateBounds | null>(null);

  useEffect(() => {
    const now = new Date();
    const ts = now.getTime();
    setDateBounds({
      todayStr: now.toISOString().slice(0, 10),
      weekEndStr: new Date(ts + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      in48hStr: new Date(ts + 48 * 60 * 60 * 1000).toISOString().slice(0, 10),
      formattedDate: now.toLocaleDateString('ro-RO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    });
  }, []);

  const activeProjectsCount = projects.filter((p) => p.status === 'active').length;
  const openTasksCount = tasks.filter((t) => t.status !== 'done').length;

  return (
    <div className="mx-auto max-w-5xl space-y-7 px-6 py-7">
      {/* ASANA-STYLE CALM HERO HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs capitalize text-zinc-500">
            {dateBounds?.formattedDate || 'Astăzi'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100">
            Salut, Petre
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {activeProjectsCount} proiecte active
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              {openTasksCount} task-uri deschise
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1">
              {people.length} alumni în CRM
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAiStatus(
              'Fă-mi un status update complet pe ce se întâmplă acum în Alumni: proiecte active, ce arde la deadline-uri, ce este marcat de discutat cu Vlad (PM), milestone-uri în așteptare și blocaje pe departamente.'
            )
          }
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/[0.16] hover:bg-white/[0.07]"
        >
          <span className="text-emerald-400">✦</span>
          <span>Rezumat AI Live</span>
        </button>
      </div>

      {/* ZONA 1 — FOCUSUL MEU & NECESITĂ ATENȚIE */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Focusul Meu */}
        <FocusPanel
          tasks={tasks}
          dateBounds={dateBounds}
          busyId={busyId}
          setBusyId={setBusyId}
          onRefresh={onRefresh}
          onOpenTaskModal={onOpenTaskModal}
        />

        {/* Necesită atenție (Vlad PM + Deadline-uri <48h + Milestone-uri) */}
        <AttentionPanel
          projects={projects}
          tasks={tasks}
          dateBounds={dateBounds}
          busyId={busyId}
          setBusyId={setBusyId}
          onRefresh={onRefresh}
          onOpenTaskModal={onOpenTaskModal}
        />
      </div>

      {/* ZONA 2 — POST-IT STICKY NOTES */}
      <PostItBoard
        postItNotes={postItNotes}
        busyId={busyId}
        setBusyId={setBusyId}
        onRefresh={onRefresh}
      />

      {/* ZONA 3 — PULS DEPARTAMENTE */}
      <DepartmentPulse
        people={people}
        projects={projects}
        tasks={tasks}
        onSelectDepartment={onSelectDepartment}
      />
    </div>
  );
}
