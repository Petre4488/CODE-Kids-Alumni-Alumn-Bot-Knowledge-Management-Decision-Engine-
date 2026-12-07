'use client';

// Prompt Studio pe tot ecranul: template-uri rapide, personale și modificatori.

import { THINKING_MODES, ThinkingMode } from '../../lib/model-router';
import { BUILTIN_PROMPT_TEMPLATES, OUTPUT_MODIFIERS } from './constants';
import type { ChatCore } from '../../hooks/useChatCore';
import type { CustomTemplates } from '../../hooks/useCustomTemplates';
import type { AskChat } from '../../hooks/useAskChat';

interface PromptStudioModalProps {
  estimatedPromptTokens: number;
  core: ChatCore;
  studio: CustomTemplates;
  ask: AskChat;
}

export function PromptStudioModal({ estimatedPromptTokens, core, studio, ask }: PromptStudioModalProps) {
  const {
    input,
    setInput,
    webMode,
    setWebMode,
    decisionMode,
    thinkingMode,
    setThinkingMode,
    maxIterations,
    loading,
    toggleDecisionMode,
  } = core;
  const {
    setPromptStudioOpen,
    customTemplates,
    savingTplName,
    setSavingTplName,
    showSaveTplInput,
    setShowSaveTplInput,
    saveCurrentAsTemplate,
    deleteCustomTemplate,
    applyTemplate,
  } = studio;
  const {
    sendQuestion,
  } = ask;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0C0F]/95 p-4 backdrop-blur-md">
      <div className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/80 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-400">✦</span>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Prompt Engineering Studio
              </h3>
              <p className="text-[11px] text-zinc-500">
                Enter = rând nou · Ctrl + Enter = trimite direct în conversație
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              {(Object.keys(THINKING_MODES) as ThinkingMode[]).map((modeKey) => {
                const m = THINKING_MODES[modeKey];
                return (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setThinkingMode(modeKey)}
                    className={`rounded px-2 py-1 text-[11px] font-medium ${
                      thinkingMode === modeKey
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {m.icon} {m.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setWebMode((p) => !p)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                webMode
                  ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              🌐 /web
            </button>

            <button
              type="button"
              onClick={toggleDecisionMode}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                decisionMode
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              🧠 Decizie {decisionMode ? `(${maxIterations}x)` : ''}
            </button>

            <button
              type="button"
              onClick={() => setPromptStudioOpen(false)}
              className="rounded-lg border border-zinc-700 px-2.5 py-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              ✕ Închide
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 md:grid-cols-[270px_1fr]">
          <aside className="space-y-4 overflow-y-auto border-r border-zinc-800 bg-zinc-900/40 p-4 text-xs">
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Template-uri Rapide
              </p>
              {BUILTIN_PROMPT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 p-2.5 text-left transition hover:border-emerald-500/40 hover:bg-zinc-900"
                >
                  <div className="font-medium text-zinc-200">{tpl.label}</div>
                  <div className="mt-0.5 text-[10px] text-zinc-500">{tpl.category}</div>
                </button>
              ))}
            </div>

            <div className="space-y-1.5 border-t border-zinc-800 pt-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Template-urile Mele ({customTemplates.length})
                </p>
                <button
                  type="button"
                  disabled={!input.trim()}
                  onClick={() => setShowSaveTplInput((s) => !s)}
                  className="text-[11px] text-emerald-400 hover:underline disabled:opacity-40"
                >
                  + Salvează
                </button>
              </div>

              {showSaveTplInput && (
                <div className="flex gap-1 pt-1">
                  <input
                    type="text"
                    autoFocus
                    value={savingTplName}
                    onChange={(e) => setSavingTplName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveCurrentAsTemplate();
                    }}
                    placeholder="Nume template..."
                    className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={saveCurrentAsTemplate}
                    className="rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white"
                  >
                    OK
                  </button>
                </div>
              )}

              {customTemplates.length === 0 ? (
                <p className="text-[11px] text-zinc-600">
                  Scrie un prompt și apasă „+ Salvează” ca să-l refolosești oricând.
                </p>
              ) : (
                customTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="group flex items-center justify-between gap-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2 hover:border-zinc-700"
                  >
                    <button
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="min-w-0 flex-1 truncate text-left font-medium text-zinc-300 hover:text-white"
                    >
                      📌 {tpl.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomTemplate(tpl.id)}
                      className="px-1 text-[10px] text-zinc-500 opacity-0 hover:text-rose-400 group-hover:opacity-100"
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>

          <div className="flex min-h-0 flex-col p-5">
            <textarea
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  setPromptStudioOpen(false);
                  sendQuestion();
                }
                if (e.key === 'Escape') {
                  setPromptStudioOpen(false);
                }
              }}
              placeholder="Scrie promptul structurat aici (rol, context, obiective, constrângeri, format)..."
              className="min-h-0 flex-1 resize-none rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 font-mono text-sm leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-zinc-500">Adaugă rapid:</span>
              {OUTPUT_MODIFIERS.map((mod) => (
                <button
                  key={mod.label}
                  type="button"
                  onClick={() => setInput((prev) => `${prev}${mod.snippet}`)}
                  className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
                >
                  + {mod.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3 text-xs">
              <div className="flex items-center gap-3 font-mono text-[11px] text-zinc-400">
                <span>{input.length} caractere</span>
                <span>·</span>
                <span className="text-emerald-400">
                  ~{estimatedPromptTokens} tokeni estimați
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInput('')}
                  className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-400 hover:text-zinc-200"
                >
                  Golește
                </button>
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  onClick={() => {
                    setPromptStudioOpen(false);
                    sendQuestion();
                  }}
                  className={`rounded-lg px-5 py-1.5 font-medium text-white disabled:opacity-40 ${
                    decisionMode
                      ? 'bg-amber-600 hover:bg-amber-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {decisionMode
                    ? '🧠 Pornește Decizia (Ctrl+Enter)'
                    : 'Trimite (Ctrl+Enter)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
