'use client';

// Ecranul gol al chat-ului, cu întrebări de pornire.

import { STARTER_QUESTIONS } from './constants';
import type { AskChat } from '../../hooks/useAskChat';

interface ChatEmptyStateProps {
  ask: AskChat;
}

export function ChatEmptyState({ ask }: ChatEmptyStateProps) {
  const {
    sendQuestion,
  } = ask;

  return (
    <div className="mt-6 space-y-5 text-center">
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-zinc-100">
          Alumn-Bot · Conectat la Documente + CRM Live
        </h2>
        <p className="text-xs text-zinc-400">
          Poți cere status update-uri live, genera diagrame Excalidraw / grafice, exporta
          Word/Excel pe template-urile Fundației, rula decizii iterative sau aproba
          direct proiecte și task-uri.
        </p>
      </div>

      <div className="grid gap-2 text-left sm:grid-cols-2">
        {STARTER_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => sendQuestion(q)}
            className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:bg-zinc-900"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
