'use client';

import type { ProjectDrawerState } from '../../../hooks/useProjectDrawer';
import type { Project, ProjectNote } from '../../../lib/pmp-types';

interface ProjectNotesPanelProps {
  drawer: ProjectDrawerState;
  project: Project;
  projectNotes: ProjectNote[];
  busy: boolean;
}

export function ProjectNotesPanel({
  drawer,
  project: selectedProject,
  projectNotes,
  busy,
}: ProjectNotesPanelProps) {
  const { drawerNoteText, setDrawerNoteText, drawerNoteAiMem, setDrawerNoteAiMem, addProjectNote } =
    drawer;

  return (
    <div className="space-y-3">
      <h4 className="font-medium text-zinc-300">Update-uri &amp; Notițe Proiect</h4>
      <form onSubmit={addProjectNote} className="space-y-2">
        <textarea
          rows={2}
          value={drawerNoteText}
          onChange={(e) => setDrawerNoteText(e.target.value)}
          placeholder="Scrie un update de status..."
          className="w-full rounded-xl border border-white/[0.08] bg-[#0F1014] p-2.5 text-zinc-100 placeholder-zinc-600 focus:outline-none"
        />
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
            <input
              type="checkbox"
              checked={drawerNoteAiMem}
              onChange={(e) => setDrawerNoteAiMem(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Memorie AI</span>
          </label>
          <button
            type="submit"
            disabled={!drawerNoteText.trim() || busy}
            className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white disabled:opacity-40"
          >
            Adaugă
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {projectNotes
          .filter((n) => n.project_id === selectedProject.id)
          .map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"
            >
              <div className="text-[10px] text-zinc-500">
                {new Date(n.created_at).toLocaleDateString('ro-RO')}
              </div>
              <p className="mt-1 text-zinc-200">{n.content}</p>
            </div>
          ))}
      </div>
    </div>
  );
}
