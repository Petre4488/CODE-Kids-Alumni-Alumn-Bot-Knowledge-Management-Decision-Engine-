'use client';

// Sesiunea de decizie iterativă: pașii, feedback-ul și rezumatul final.

import { renderMessageContent } from './MessageContent';
import type { DecisionSession } from './types';
import type { ChatCore } from '../../hooks/useChatCore';
import type { ChatNotes } from '../../hooks/useChatNotes';
import type { DecisionEngine } from '../../hooks/useDecisionEngine';
import type { AskChat } from '../../hooks/useAskChat';

interface DecisionSessionPanelProps {
  decisionSession: DecisionSession;
  feedbackTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  core: ChatCore;
  notes: ChatNotes;
  decision: DecisionEngine;
  ask: AskChat;
}

export function DecisionSessionPanel({ decisionSession, feedbackTextareaRef, core, notes, decision, ask }: DecisionSessionPanelProps) {
  const {
    loading,
    stepFeedbackInput,
    setStepFeedbackInput,
    startNewChat,
  } = core;
  const {
    editingDecisionNoteId,
    setEditingDecisionNoteId,
    savedNotes,
    savingNoteId,
    updateDecisionFinalSummary,
    saveNote,
  } = notes;
  const {
    runDecisionStep,
  } = decision;
  const {
    convertDecisionToTasks,
  } = ask;

  return (
    <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-zinc-900/90 p-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
        <div>
          <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
            🧠 SESIUNE DECIZIE ({decisionSession.maxIterations} iterații)
          </span>
          <h3 className="mt-1 text-sm font-semibold text-zinc-100">
            {decisionSession.topic}
          </h3>
        </div>
        <button
          type="button"
          onClick={startNewChat}
          className="rounded border border-zinc-700 px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800"
        >
          Închide
        </button>
      </div>

      {decisionSession.needsWebPermission && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs">
          <p className="text-zinc-200">{decisionSession.permissionMessage}</p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() =>
                runDecisionStep({
                  topic: decisionSession.topic,
                  step: 0,
                  maxIter: decisionSession.maxIterations,
                  useWeb: true,
                })
              }
              className="rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white"
            >
              🌐 Da, caută online
            </button>
            <button
              type="button"
              onClick={() =>
                runDecisionStep({
                  topic: decisionSession.topic,
                  step: 0,
                  maxIter: decisionSession.maxIterations,
                  useWeb: false,
                  allowNoKbFallback: true,
                })
              }
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-zinc-300"
            >
              Continuă fără web
            </button>
          </div>
        </div>
      )}

      {decisionSession.steps.map((s, idx) => {
        const isLastStep = idx === decisionSession.steps.length - 1;
        const isFinalIteration = s.step === decisionSession.maxIterations;

        return (
          <div
            key={s.id}
            className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/90 p-3.5"
          >
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1.5 font-mono text-[11px]">
              <span className="font-semibold text-amber-400">
                {s.step === 0
                  ? 'PAS 0 · ÎNTREBĂRI DE ALINIERE'
                  : isFinalIteration
                    ? `ITERAȚIA ${s.step}/${decisionSession.maxIterations} · PROPUNERE FINALĂ`
                    : `ITERAȚIA ${s.step}/${decisionSession.maxIterations} · STRESS-TEST & OPȚIUNI`}
              </span>
              <span className="text-zinc-500">
                {s.usage.totalTokens.toLocaleString()} tok
              </span>
            </div>

            <div className="text-sm leading-relaxed text-zinc-100">
              {renderMessageContent(
                s.aiOutput,
                decisionSession.researchCache?.webSources
              )}
            </div>

            {s.userFeedback && (
              <div className="whitespace-pre-wrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <strong>Input-ul tău:</strong> {s.userFeedback}
              </div>
            )}

            {isLastStep && !isFinalIteration && !loading && (
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs">
                <textarea
                  ref={feedbackTextareaRef}
                  rows={2}
                  value={stepFeedbackInput}
                  onChange={(e) => setStepFeedbackInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (stepFeedbackInput.trim()) {
                        runDecisionStep({
                          topic: decisionSession.topic,
                          step: s.step + 1,
                          maxIter: decisionSession.maxIterations,
                          useWeb: decisionSession.webSearch,
                          existingSession: decisionSession,
                          feedbackForPreviousStep: stepFeedbackInput.trim(),
                        });
                      }
                    }
                  }}
                  placeholder="Răspunsul sau direcția ta pentru iterația următoare... (Enter = trimite · Shift+Enter = rând nou)"
                  className="max-h-[220px] min-h-[56px] w-full resize-none overflow-y-auto rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!stepFeedbackInput.trim()}
                    onClick={() =>
                      runDecisionStep({
                        topic: decisionSession.topic,
                        step: s.step + 1,
                        maxIter: decisionSession.maxIterations,
                        useWeb: decisionSession.webSearch,
                        existingSession: decisionSession,
                        feedbackForPreviousStep: stepFeedbackInput.trim(),
                      })
                    }
                    className="rounded-lg bg-violet-600 px-3 py-1.5 font-medium text-white disabled:opacity-40"
                  >
                    Trimite → Iterația {s.step + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runDecisionStep({
                        topic: decisionSession.topic,
                        step: s.step + 1,
                        maxIter: decisionSession.maxIterations,
                        useWeb: decisionSession.webSearch,
                        existingSession: decisionSession,
                      })
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-300"
                  >
                    Continuă fără input
                  </button>
                </div>
              </div>
            )}

            {isLastStep && isFinalIteration && (
              <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-300">
                    📌 Rezumat Decizie pentru Notes
                  </span>
                  {!savedNotes[s.id] && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDecisionNoteId(
                          editingDecisionNoteId === s.id ? null : s.id
                        )
                      }
                      className="rounded px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                    >
                      {editingDecisionNoteId === s.id
                        ? '✓ Gata editarea'
                        : '✏️ Editează'}
                    </button>
                  )}
                </div>

                {editingDecisionNoteId === s.id ? (
                  <textarea
                    rows={6}
                    value={s.finalSummary || `Decizie (${decisionSession.topic})`}
                    onChange={(e) =>
                      updateDecisionFinalSummary(s.id, e.target.value)
                    }
                    className="w-full rounded-lg border border-emerald-400/40 bg-zinc-950 p-2.5 text-xs leading-relaxed text-zinc-100 focus:outline-none"
                  />
                ) : (
                  <div className="whitespace-pre-wrap rounded-lg border border-emerald-500/15 bg-zinc-950/60 p-2.5 leading-relaxed text-zinc-200">
                    {s.finalSummary || `Decizie (${decisionSession.topic})`}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      convertDecisionToTasks(
                        decisionSession.topic,
                        s.finalSummary || s.aiOutput.slice(0, 1200)
                      )
                    }
                    className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 font-medium text-sky-200 hover:bg-sky-500/30"
                  >
                    ✦ Generează Proiect & Task-uri
                  </button>

                  {savedNotes[s.id] ? (
                    <span className="font-semibold text-emerald-400">
                      ✓ Salvat în Notes
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={savingNoteId === s.id}
                      onClick={() =>
                        saveNote(
                          s.id,
                          s.finalSummary || `Decizie (${decisionSession.topic})`
                        )
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
                    >
                      {savingNoteId === s.id
                        ? 'Salvez...'
                        : '📌 Salvează în Notes'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
