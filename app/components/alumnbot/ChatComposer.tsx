'use client';

// Footer-ul chat-ului: moduri de gândire, /web, decizie, prompt.

import { THINKING_MODES, ThinkingMode } from '../../lib/model-router';
import type { ChatCore } from '../../hooks/useChatCore';
import type { CustomTemplates } from '../../hooks/useCustomTemplates';
import type { AskChat } from '../../hooks/useAskChat';

interface ChatComposerProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  estimatedPromptTokens: number;
  core: ChatCore;
  studio: CustomTemplates;
  ask: AskChat;
}

export function ChatComposer({ textareaRef, estimatedPromptTokens, core, studio, ask }: ChatComposerProps) {
  const {
    input,
    setInput,
    webMode,
    setWebMode,
    decisionMode,
    thinkingMode,
    setThinkingMode,
    autoEscalate,
    setAutoEscalate,
    maxIterations,
    setMaxIterations,
    loading,
    toggleDecisionMode,
  } = core;
  const {
    setPromptStudioOpen,
  } = studio;
  const {
    sendQuestion,
  } = ask;

  return (
    <footer className="border-t border-zinc-800 bg-zinc-900/90 px-4 py-2.5">
      <div className="mx-auto max-w-3xl space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/90 px-2.5 py-1.5 text-xs">
          <div className="flex items-center gap-1">
            {(Object.keys(THINKING_MODES) as ThinkingMode[]).map((modeKey) => {
              const m = THINKING_MODES[modeKey];
              const isSelected = thinkingMode === modeKey;
              return (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => setThinkingMode(modeKey)}
                  className={`rounded-md border px-2 py-0.5 font-medium transition ${
                    isSelected
                      ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                      : 'border-transparent text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  {m.icon} {m.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
              <input
                type="checkbox"
                checked={autoEscalate}
                onChange={(e) => setAutoEscalate(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Auto-escaladare (⚡→🎯)</span>
            </label>

            <button
              type="button"
              onClick={() => setPromptStudioOpen(true)}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              ⛶ Prompt Studio
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion();
          }}
          className="rounded-xl border border-zinc-700/90 bg-zinc-950 p-2 focus-within:border-emerald-500/70"
        >
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendQuestion();
              }
            }}
            placeholder="Scrie promptul... (Enter = trimite · Shift+Enter = rând nou · ⛶ pentru Prompt Studio)"
            disabled={loading}
            className="max-h-[180px] min-h-[52px] w-full resize-none overflow-y-auto bg-transparent px-2 py-1 text-xs leading-relaxed text-zinc-100 placeholder-zinc-500 focus:outline-none"
          />

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWebMode((prev) => !prev)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                  webMode
                    ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                🌐 /web
              </button>

              <button
                type="button"
                onClick={toggleDecisionMode}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                  decisionMode
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                🧠 Decizie
              </button>

              {decisionMode && (
                <select
                  value={maxIterations}
                  onChange={(e) => setMaxIterations(Number(e.target.value))}
                  className="rounded-lg border border-amber-500/40 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-amber-300"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} iterații
                    </option>
                  ))}
                </select>
              )}

              {input.trim().length > 0 && (
                <span className="ml-1 font-mono text-[10px] text-zinc-500">
                  ~{estimatedPromptTokens} tok
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPromptStudioOpen(true)}
                title="Extinde pe tot ecranul"
                className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"
              >
                ⛶
              </button>

              <button
                type="submit"
                disabled={loading || !input.trim()}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium text-white disabled:opacity-40 ${
                  decisionMode
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {decisionMode ? 'Pornește' : 'Trimite'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </footer>
  );
}
