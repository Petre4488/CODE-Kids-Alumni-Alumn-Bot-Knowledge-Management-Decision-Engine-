'use client';

// Motorul de decizie iterativ: rulează un pas prin /api/decision și salvează sesiunea.

import { extractFinalDecisionSummary } from '../lib/ai-output-parsers';
import type { DecisionSession, DecisionStepRecord } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';

export function useDecisionEngine(core: ChatCore) {
  const {
    setMessages,
    department,
    thinkingMode,
    setLoading,
    activeSessionId,
    setActiveSessionId,
    setDecisionSession,
    setStepFeedbackInput,
    setSessionStats,
    setAllTimeStats,
    upsertSidebarSession,
  } = core;

  async function runDecisionStep(params: {
    topic: string;
    step: number;
    maxIter: number;
    useWeb: boolean;
    allowNoKbFallback?: boolean;
    existingSession?: DecisionSession | null;
    feedbackForPreviousStep?: string;
  }) {
    const {
      topic,
      step,
      maxIter,
      useWeb,
      allowNoKbFallback = false,
      existingSession = null,
      feedbackForPreviousStep,
    } = params;

    setLoading(true);

    const updatedSteps: DecisionStepRecord[] = existingSession
      ? existingSession.steps.map((s, idx) =>
          idx === existingSession.steps.length - 1 && feedbackForPreviousStep
            ? { ...s, userFeedback: feedbackForPreviousStep }
            : s
        )
      : [];

    try {
      const res = await fetch('/api/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          step,
          maxIterations: maxIter,
          department: department || null,
          webSearch: useWeb,
          thinkingMode,
          allowNoKbFallback,
          researchCache: existingSession?.researchCache || null,
          history: updatedSteps.map((s) => ({
            step: s.step,
            aiOutput: s.aiOutput,
            userFeedback: s.userFeedback,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare în motorul de decizie.');

      const addedTokens = data.usage?.totalTokens ?? 0;
      const addedCostUsd = data.usage?.estimatedCostUsd ?? 0;

      if (data.usage) {
        setSessionStats((prev) => ({
          totalTokens: prev.totalTokens + addedTokens,
          totalCostUsd: prev.totalCostUsd + addedCostUsd,
        }));
      }
      if (data.allTime) setAllTimeStats(data.allTime);

      if (data.needsWebPermission) {
        setDecisionSession({
          topic,
          maxIterations: maxIter,
          webSearch: false,
          researchCache: null,
          needsWebPermission: true,
          permissionMessage: data.message,
          steps: [],
        });
        return;
      }

      const { cleanContent, extracted } = extractFinalDecisionSummary(data.output);

      const newStepRecord: DecisionStepRecord = {
        id: crypto.randomUUID(),
        step,
        aiOutput: cleanContent,
        finalSummary: extracted,
        usage: data.usage,
      };

      const nextDecisionState: DecisionSession = {
        topic,
        maxIterations: maxIter,
        webSearch: useWeb,
        researchCache: data.researchCache,
        needsWebPermission: false,
        steps: [...updatedSteps, newStepRecord],
      };

      setDecisionSession(nextDecisionState);
      setStepFeedbackInput('');

      if (!activeSessionId) {
        const saveRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: topic.slice(0, 60),
            department: department || null,
            sessionType: 'decision',
            decisionState: nextDecisionState,
            addedTokens,
            addedCostUsd,
          }),
        });
        const saveData = await saveRes.json();
        if (saveData.session) {
          setActiveSessionId(saveData.session.id);
          upsertSidebarSession(saveData.session);
        }
      } else {
        const patchRes = await fetch(`/api/sessions/${activeSessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionState: nextDecisionState,
            addedTokens,
            addedCostUsd,
          }),
        });
        const patchData = await patchRes.json();
        if (patchData.session) upsertSidebarSession(patchData.session);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'A apărut o eroare.';
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'assistant', content: `⚠️ Eroare Decizie: ${errMsg}` },
      ]);
      setDecisionSession(null);
    } finally {
      setLoading(false);
    }
  }

  return {
    runDecisionStep,
  };
}

export type DecisionEngine = ReturnType<typeof useDecisionEngine>;
