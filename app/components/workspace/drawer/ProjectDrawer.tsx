'use client';

import type { ProjectDrawerState } from '../../../hooks/useProjectDrawer';
import type { Person, Project, ProjectNote, TaskItem } from '../../../lib/pmp-types';
import { ProjectDetailsForm } from './ProjectDetailsForm';
import { ProjectNotesPanel } from './ProjectNotesPanel';
import { ProjectTasksPanel } from './ProjectTasksPanel';

interface ProjectDrawerProps {
  drawer: ProjectDrawerState;
  project: Project;
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  projectNotes: ProjectNote[];
  personMap: Map<string, Person>;
  taskMap: Map<string, TaskItem>;
  busy: boolean;
  onAskAiContext: (prompt: string) => void;
  onOpenTaskModal: (task: TaskItem) => void;
  onRefresh: () => Promise<void>;
}

export function ProjectDrawer({
  drawer,
  project: selectedProject,
  people,
  projects,
  tasks,
  projectNotes,
  personMap,
  taskMap,
  busy,
  onAskAiContext,
  onOpenTaskModal,
  onRefresh,
}: ProjectDrawerProps) {
  const {
    drawerIsCoreTeam,
    setDrawerIsCoreTeam,
    drawerNeedsPmSync,
    setDrawerNeedsPmSync,
    setDrawerDetailsDirty,
    setSelectedProjectId,
    handleDeleteProject,
  } = drawer;

  return (
    <div className="fixed inset-y-3 right-3 z-40 flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#15171D] shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDrawerIsCoreTeam((c) => !c);
              setDrawerDetailsDirty(true);
            }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              drawerIsCoreTeam
                ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {drawerIsCoreTeam ? '✦ Core Team' : '◎ Alumni Dept'}
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerNeedsPmSync((v) => !v);
              setDrawerDetailsDirty(true);
            }}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              drawerNeedsPmSync
                ? 'border-violet-400/40 bg-violet-500/20 text-violet-200'
                : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {drawerNeedsPmSync ? '💬 De vorbit cu Vlad (PM)' : '💬 Vlad (PM)'}
          </button>

          <span className="font-mono text-xs font-semibold text-emerald-400">
            {selectedProject.progress}%
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onAskAiContext(
                `Analizează proiectul „${selectedProject.title}” (${
                  selectedProject.is_core_team ? 'Core Team' : 'Alumni'
                }, progres ${selectedProject.progress}%, deadline ${
                  selectedProject.deadline || 'nesetat'
                }): ce task-uri sunt blocate și ce pași recomanzi?`
              )
            }
            className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/[0.08]"
          >
            ✦ Ask AI
          </button>
          <button
            type="button"
            onClick={() => handleDeleteProject(selectedProject.id)}
            className="rounded-lg border border-rose-500/20 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/15"
          >
            Șterge
          </button>
          <button
            type="button"
            onClick={() => setSelectedProjectId(null)}
            className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:text-zinc-200"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
        <ProjectDetailsForm
          drawer={drawer}
          project={selectedProject}
          people={people}
          projects={projects}
          tasks={tasks}
          personMap={personMap}
          busy={busy}
          onRefresh={onRefresh}
        />

        <ProjectTasksPanel
          drawer={drawer}
          project={selectedProject}
          people={people}
          tasks={tasks}
          personMap={personMap}
          taskMap={taskMap}
          onOpenTaskModal={onOpenTaskModal}
          onRefresh={onRefresh}
        />

        <ProjectNotesPanel
          drawer={drawer}
          project={selectedProject}
          projectNotes={projectNotes}
          busy={busy}
        />
      </div>
    </div>
  );
}
