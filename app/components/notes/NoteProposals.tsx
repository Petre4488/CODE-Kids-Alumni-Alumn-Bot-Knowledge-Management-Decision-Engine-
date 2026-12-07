'use client';

import type { NotesHub } from '../../hooks/useNotesHub';

/** Acțiunile extrase de AI dintr-o notiță; se aplică doar la click. */
export function NoteProposals({ noteId, hub }: { noteId: string; hub: NotesHub }) {
  const { noteProposals, appliedProposalIds, applyExtractedProposal } = hub;
  if (!noteProposals[noteId]) return null;

  return (
    <div className="mt-2.5 space-y-1.5 rounded-xl bg-[#0F1014] p-2.5">
      {noteProposals[noteId].length === 0 ? (
        <p className="text-[11px] text-zinc-500">
          Nicio acțiune concretă detectată.
        </p>
      ) : (
        noteProposals[noteId].map((prop) => (
          <div
            key={prop.id}
            className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[11px]"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium text-zinc-200">
                {prop.title}
              </div>
              <div className="text-[10px] text-zinc-500">
                {prop.department}
                {prop.assignee_name ? ` · ${prop.assignee_name}` : ''}
              </div>
            </div>

            {appliedProposalIds[prop.id] ? (
              <span className="text-emerald-400">✓ Aplicat</span>
            ) : (
              <button
                type="button"
                onClick={() => applyExtractedProposal(prop)}
                className="rounded-md bg-zinc-100 px-2.5 py-1 font-medium text-zinc-900"
              >
                Aplică
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}
