'use client';

import type { NotesHub } from '../../hooks/useNotesHub';
import type { GeneralNote } from '../../lib/pmp-types';
import { NoteProposals } from './NoteProposals';

export function GeneralNoteCard({ note: n, hub }: { note: GeneralNote; hub: NotesHub }) {
  const {
    editingNoteKey,
    setEditingNoteKey,
    editTitle,
    setEditTitle,
    editCategory,
    setEditCategory,
    editContent,
    setEditContent,
    extractingNoteId,
    saveEditedNote,
    deleteAnyNote,
    toggleNoteMemory,
    handleExtractActions,
  } = hub;
  const isEditing = editingNoteKey === `general-${n.id}`;
  return (
    <div
      className="rounded-2xl border border-white/[0.06] bg-[#15171D] p-4 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-500">📝 {n.category}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              toggleNoteMemory('general', n.id, !n.is_ai_memory)
            }
            className={`rounded-md px-2 py-0.5 text-[10px] ${
              n.is_ai_memory
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-white/[0.04] text-zinc-500'
            }`}
          >
            {n.is_ai_memory ? 'Memorie AI' : '+ Memorie'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingNoteKey(isEditing ? null : `general-${n.id}`);
              setEditTitle(n.title);
              setEditCategory(n.category);
              setEditContent(n.content);
            }}
            className="text-[11px] text-zinc-400 hover:text-white"
          >
            {isEditing ? 'Anulează' : 'Editează'}
          </button>
          <button
            type="button"
            onClick={() => deleteAnyNote('general', n.id)}
            className="text-[11px] text-rose-400 hover:text-rose-300"
          >
            Șterge
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-2 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-[#0F1014] px-2.5 py-1.5 text-zinc-100"
            />
            <input
              type="text"
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              className="rounded-lg border border-white/[0.1] bg-[#0F1014] px-2.5 py-1.5 text-zinc-100"
            />
          </div>
          <textarea
            rows={3}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full rounded-xl border border-white/[0.1] bg-[#0F1014] p-2.5 text-zinc-100"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => saveEditedNote('general', n.id)}
              className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900"
            >
              Salvează
            </button>
          </div>
        </div>
      ) : (
        <>
          <h4 className="mt-1.5 font-semibold text-zinc-100">{n.title}</h4>
          <p className="mt-1 whitespace-pre-wrap text-zinc-300">
            {n.content}
          </p>

          <div className="mt-3 flex items-center justify-end pt-2">
            <button
              type="button"
              disabled={extractingNoteId === n.id}
              onClick={() =>
                handleExtractActions(n.id, n.title, n.content)
              }
              className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
            >
              {extractingNoteId === n.id
                ? 'Analizez...'
                : '✦ Extrage acțiuni'}
            </button>
          </div>
        </>
      )}

      <NoteProposals noteId={n.id} hub={hub} />
    </div>
  );
}
