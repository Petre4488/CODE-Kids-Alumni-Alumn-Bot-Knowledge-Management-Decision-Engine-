'use client';

// Propunerea de notă din răspunsul AI (se salvează doar la click).

import type { Message } from './types';
import type { ChatNotes } from '../../hooks/useChatNotes';

interface NoteProposalCardProps {
  msg: Message;
  notes: ChatNotes;
}

export function NoteProposalCard({ msg, notes }: NoteProposalCardProps) {
  const {
    savedNotes,
    savingNoteId,
    editingNoteMsgId,
    setEditingNoteMsgId,
    updateNoteProposalText,
    saveNote,
  } = notes;

  if (!msg.noteProposal) return null;

  return (
    <div className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-xs">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-semibold text-violet-300">
          📌 Propunere Notă (Memorie AI)
        </span>
        {!savedNotes[msg.id] && (
          <button
            type="button"
            onClick={() =>
              setEditingNoteMsgId(
                editingNoteMsgId === msg.id ? null : msg.id
              )
            }
            className="rounded px-2 py-0.5 text-[11px] text-violet-200/80 hover:bg-violet-500/20 hover:text-white"
          >
            {editingNoteMsgId === msg.id ? '✓ Gata editarea' : '✏️ Editează'}
          </button>
        )}
      </div>

      {editingNoteMsgId === msg.id ? (
        <textarea
          rows={6}
          value={msg.noteProposal}
          onChange={(e) =>
            updateNoteProposalText(msg.id, e.target.value)
          }
          className="w-full rounded-lg border border-violet-400/40 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 focus:border-violet-400 focus:outline-none"
        />
      ) : (
        <div className="whitespace-pre-wrap rounded-lg border border-violet-500/15 bg-zinc-950/60 p-2.5 leading-relaxed text-zinc-200">
          {msg.noteProposal}
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-400">
          Este decisă? O adaug în Notes?
        </span>
        {savedNotes[msg.id] ? (
          <span className="font-medium text-emerald-400">
            ✓ Salvat în Notes
          </span>
        ) : (
          <button
            type="button"
            onClick={() => saveNote(msg.id, msg.noteProposal!)}
            disabled={savingNoteId === msg.id}
            className="rounded-lg bg-violet-600 px-3 py-1.5 font-medium text-white hover:bg-violet-500"
          >
            {savingNoteId === msg.id ? 'Salvez...' : 'Da, adaugă în Notes'}
          </button>
        )}
      </div>
    </div>
  );
}
