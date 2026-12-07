'use client';

// Sursele, modelul, costul și butonul manual de notă de sub un mesaj.

import { THINKING_MODES } from '../../lib/model-router';
import type { Message } from './types';
import type { ChatNotes } from '../../hooks/useChatNotes';

interface MessageMetaProps {
  msg: Message;
  notes: ChatNotes;
}

export function MessageMeta({ msg, notes }: MessageMetaProps) {
  const {
    savedNotes,
    openManualNoteForMessage,
  } = notes;

  return (
    <>
      {msg.sources && msg.sources.length > 0 && (
        <div className="mt-3 border-t border-zinc-800 pt-2">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Documente interne consultate
          </p>
          <div className="flex flex-wrap gap-1.5">
            {msg.sources.map((s) => (
              <span
                key={s.title}
                className="inline-flex items-center gap-1 rounded border border-zinc-800 bg-zinc-950/80 px-2 py-0.5 text-[10px] text-zinc-400"
              >
                <span className="max-w-[200px] truncate">{s.title}</span>
                <span className="font-mono text-emerald-400">
                  {(s.similarity * 100).toFixed(0)}%
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {msg.webSources && msg.webSources.length > 0 && (
        <div className="mt-2.5 border-t border-zinc-800 pt-2">
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-sky-400">
            Surse externe
          </p>
          <div className="flex flex-wrap gap-1.5">
            {msg.webSources.map((w) => (
              <a
                key={w.url}
                href={w.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-[260px] items-center gap-1 truncate rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300 hover:bg-sky-500/20"
              >
                <span>🔗</span>
                <span className="truncate">{w.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Footer Mesaj: Model + Tokeni + Cost + Buton manual Notes */}
      {msg.role === 'assistant' && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-zinc-800/70 pt-1.5 font-mono text-[11px] text-zinc-400">
          {msg.modelInfo && (
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
              {THINKING_MODES[msg.modelInfo.mode].icon}{' '}
              {THINKING_MODES[msg.modelInfo.mode].label}
            </span>
          )}
          {msg.usage && (
            <>
              <span className="text-emerald-400">
                {msg.usage.totalTokens.toLocaleString()} tok
              </span>
              <span className="text-amber-400/90">
                · ${msg.usage.estimatedCostUsd.toFixed(5)}
              </span>
            </>
          )}
          {msg.modelInfo?.escalatedReason && (
            <span className="text-sky-400">
              · ↑ {msg.modelInfo.escalatedReason}
            </span>
          )}

          {!msg.noteProposal && !savedNotes[msg.id] && (
            <button
              type="button"
              onClick={() => openManualNoteForMessage(msg)}
              className="ml-auto rounded border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-sans text-[10px] text-violet-300 transition hover:bg-violet-500/20"
            >
              📌 Salvează în Notes
            </button>
          )}
        </div>
      )}
    </>
  );
}
