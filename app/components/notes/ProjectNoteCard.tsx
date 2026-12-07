'use client';

import type { NotesHub } from '../../hooks/useNotesHub';
import type { Project, ProjectNote } from '../../lib/pmp-types';
import { NoteProposals } from './NoteProposals';

interface ProjectNoteCardProps {
  note: ProjectNote;
  parentProj: Project | undefined;
  hub: NotesHub;
}

export function ProjectNoteCard({ note: pn, parentProj, hub }: ProjectNoteCardProps) {
  const {
    editingNoteKey,
    setEditingNoteKey,
    editContent,
    setEditContent,
    extractingNoteId,
    saveEditedNote,
    deleteAnyNote,
    toggleNoteMemory,
    handleExtractActions,
  } = hub;
  const isEditing = editingNoteKey === `project-${pn.id}`;
  return (
    <div
      className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-sky-300">
          📁 {parentProj?.title || 'Proiect'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              toggleNoteMemory('project', pn.id, !pn.is_ai_memory)
            }
            className={`rounded-md px-2 py-0.5 text-[10px] ${
              pn.is_ai_memory
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-white/[0.04] text-zinc-500'
            }`}
          >
            {pn.is_ai_memory ? 'Memorie AI' : '+ Memorie'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingNoteKey(isEditing ? null : `project-${pn.id}`);
              setEditContent(pn.content);
            }}
            className="text-[11px] text-zinc-400 hover:text-white"
          >
            {isEditing ? 'Anulează' : 'Editează'}
          </button>
          <button
            type="button"
            onClick={() => deleteAnyNote('project', pn.id)}
            className="text-[11px] text-rose-400 hover:text-rose-300"
          >
            Șterge
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-2 space-y-2">
          <textarea
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full rounded-xl border border-white/[0.1] bg-[#0F1014] p-2.5 text-zinc-100"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => saveEditedNote('project', pn.id)}
              className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900"
            >
              Salvează
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 whitespace-pre-wrap text-zinc-200">
            {pn.content}
          </p>
          <div className="mt-3 flex items-center justify-between pt-2">
            <span className="text-[10px] text-zinc-500">
              {new Date(pn.created_at).toLocaleDateString('ro-RO')}
            </span>
            <button
              type="button"
              disabled={extractingNoteId === pn.id}
              onClick={() =>
                handleExtractActions(
                  pn.id,
                  parentProj?.title || 'Proiect',
                  pn.content
                )
              }
              className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
            >
              {extractingNoteId === pn.id
                ? 'Analizez...'
                : '✦ Extrage acțiuni'}
            </button>
          </div>
        </>
      )}

      <NoteProposals noteId={pn.id} hub={hub} />
    </div>
  );
}
