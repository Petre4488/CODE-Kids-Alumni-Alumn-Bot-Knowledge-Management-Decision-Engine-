'use client';

import type { NotesHub } from '../../hooks/useNotesHub';
import { DEPARTMENTS, Project } from '../../lib/pmp-types';

export function NoteComposer({ projects, hub }: { projects: Project[]; hub: NotesHub }) {
  const {
    noteTitle,
    setNoteTitle,
    noteCategory,
    setNoteCategory,
    noteContent,
    setNoteContent,
    noteAiMemory,
    setNoteAiMemory,
    noteDestination,
    setNoteDestination,
    noteTargetProjectId,
    setNoteTargetProjectId,
    handleCreateUnifiedNote,
  } = hub;

  return (
    <form
      onSubmit={handleCreateUnifiedNote}
      className="space-y-3 rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl bg-[#0F1014] p-1">
          {[
            { id: 'general', label: '📝 Notiță Ședință / Generală' },
            { id: 'project', label: '📁 Legată de Proiect' },
            { id: 'postit', label: '📌 Post-it Personal (Dashboard)' },
          ].map((dest) => (
            <button
              key={dest.id}
              type="button"
              onClick={() =>
                setNoteDestination(dest.id as 'general' | 'postit' | 'project')
              }
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                noteDestination === dest.id
                  ? 'bg-white/[0.12] text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {dest.label}
            </button>
          ))}
        </div>

        {noteDestination !== 'postit' && (
          <label className="flex cursor-pointer items-center gap-2 text-zinc-400">
            <input
              type="checkbox"
              checked={noteAiMemory}
              onChange={(e) => setNoteAiMemory(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Memorie live AI</span>
          </label>
        )}
      </div>

      {noteDestination === 'general' && (
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="Titlu ședință / notiță..."
            className="rounded-xl border border-white/[0.07] bg-[#0F1014] px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none sm:col-span-2"
          />
          <input
            type="text"
            value={noteCategory}
            onChange={(e) => setNoteCategory(e.target.value)}
            placeholder="Categorie (ex: Ședință Board)"
            className="rounded-xl border border-white/[0.07] bg-[#0F1014] px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none"
          />
        </div>
      )}

      {noteDestination === 'project' && (
        <select
          required
          value={noteTargetProjectId}
          onChange={(e) => setNoteTargetProjectId(e.target.value)}
          className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] px-3 py-2 text-zinc-200 focus:outline-none"
        >
          <option value="">Alege proiectul în care se salvează notița...</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} ({DEPARTMENTS[p.department]?.label})
            </option>
          ))}
        </select>
      )}

      <textarea
        rows={3}
        required
        value={noteContent}
        onChange={(e) => setNoteContent(e.target.value)}
        placeholder="Scrie conținutul notiței..."
        className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] p-3 text-zinc-100 placeholder-zinc-600 focus:outline-none"
      />

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-lg bg-zinc-100 px-4 py-1.5 font-medium text-zinc-900 hover:bg-white"
        >
          Salvează Notița
        </button>
      </div>
    </form>
  );
}
