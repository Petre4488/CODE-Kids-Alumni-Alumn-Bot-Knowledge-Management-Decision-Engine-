'use client';

import type { NotesHub } from '../../hooks/useNotesHub';
import type { PostItNote } from '../../lib/pmp-types';
import { NoteProposals } from './NoteProposals';

export function PostItNoteCard({ note: pi, hub }: { note: PostItNote; hub: NotesHub }) {
  const {
    editingNoteKey,
    setEditingNoteKey,
    editContent,
    setEditContent,
    extractingNoteId,
    saveEditedNote,
    deleteAnyNote,
    handleExtractActions,
  } = hub;
  const isEditing = editingNoteKey === `postit-${pi.id}`;
  return (
    <div
      className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] p-4 text-xs"
    >
      <div className="flex items-center justify-between text-[11px] text-amber-300/80">
        <span>📌 Post-it Personal</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingNoteKey(isEditing ? null : `postit-${pi.id}`);
              setEditContent(pi.content);
            }}
            className="text-zinc-300 hover:text-white"
          >
            {isEditing ? 'Anulează' : 'Editează'}
          </button>
          <button
            type="button"
            onClick={() => deleteAnyNote('postit', pi.id)}
            className="text-rose-400 hover:text-rose-300"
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
              onClick={() => saveEditedNote('postit', pi.id)}
              className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900"
            >
              Salvează
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 whitespace-pre-wrap text-zinc-200">
            {pi.content}
          </p>
          <div className="mt-3 flex justify-end pt-2">
            <button
              type="button"
              disabled={extractingNoteId === pi.id}
              onClick={() =>
                handleExtractActions(pi.id, 'Post-it Dashboard', pi.content)
              }
              className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
            >
              {extractingNoteId === pi.id
                ? 'Analizez...'
                : '✦ Extrage acțiuni'}
            </button>
          </div>
        </>
      )}

      <NoteProposals noteId={pi.id} hub={hub} />
    </div>
  );
}
