'use client';

// Trimiterea întrebărilor (/api/ask), salvarea conversației și conversia deciziei în task-uri.

import { extractNoteProposal } from '../lib/ai-output-parsers';
import type { Message } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';
import type { DecisionEngine } from './useDecisionEngine';

export function useAskChat(core: ChatCore, decision: DecisionEngine) {
  const {
    messages,
    setMessages,
    input,
    setInput,
    department,
    webMode,
    setWebMode,
    decisionMode,
    setDecisionMode,
    thinkingMode,
    setThinkingMode,
    autoEscalate,
    maxIterations,
    loading,
    setLoading,
    activeSessionId,
    setActiveSessionId,
    setDecisionSession,
    setSessionStats,
    setAllTimeStats,
    isSubmittingRef,
    upsertSidebarSession,
  } = core;
  const {
    runDecisionStep,
  } = decision;

  async function sendQuestion(
    textToSend?: string,
    forceWeb = false,
    forceChatMode = false
  ) {
    const rawText = (textToSend ?? input).trim();
    if (!rawText || loading || isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    try {
      const triggerWeb = forceWeb || webMode || /^\/web\b/i.test(rawText);
      const cleanPrompt = rawText.replace(/^\/web\b\s*/i, '').trim() || rawText;

      if (decisionMode && !forceChatMode) {
        if (!textToSend) setInput('');
        setActiveSessionId(null);
        setDecisionSession(null);
        await runDecisionStep({
          topic: cleanPrompt,
          step: 0,
          maxIter: maxIterations,
          useWeb: triggerWeb,
        });
        return;
      }

      const displayQuestion =
        triggerWeb && !/^\/web\b/i.test(rawText) ? `/web ${rawText}` : rawText;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: displayQuestion,
        usedWeb: triggerWeb,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (!textToSend) setInput('');
      setWebMode(false);
      setLoading(true);

      const history = messages.map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: displayQuestion,
          department: department || null,
          webSearch: triggerWeb,
          thinkingMode,
          autoEscalate,
          history,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eroare la procesarea cererii.');

      const { cleanContent, extracted } = extractNoteProposal(data.answer);

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: cleanContent,
        noteProposal: extracted,
        actionPlan: data.actionPlan || null,
        docExport: data.docExport || null,
        meetingProposal: data.meetingProposal || null,
        mailProposal: data.mailProposal || null,
        questionAsked: cleanPrompt,
        usedWeb: triggerWeb,
        sources: data.sources,
        notesUsed: data.notesUsed,
        webSources: data.webSources,
        modelInfo: data.modelInfo,
        usage: data.usage,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      const addedTokens = data.usage?.totalTokens ?? 0;
      const addedCostUsd = data.usage?.estimatedCostUsd ?? 0;

      if (data.usage) {
        setSessionStats((prev) => ({
          totalTokens: prev.totalTokens + addedTokens,
          totalCostUsd: prev.totalCostUsd + addedCostUsd,
        }));
      }
      if (data.allTime) setAllTimeStats(data.allTime);

      if (!activeSessionId) {
        const saveRes = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanPrompt.slice(0, 60),
            department: department || null,
            sessionType: 'chat',
            messages: [userMsg, assistantMsg],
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
            messages: [userMsg, assistantMsg],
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
        { id: crypto.randomUUID(), role: 'assistant', content: `⚠️ Eroare: ${errMsg}` },
      ]);
    } finally {
      isSubmittingRef.current = false;
      setLoading(false);
    }
  }

  function convertDecisionToTasks(topic: string, summary: string) {
    setDecisionSession(null);
    setDecisionMode(false);
    setActiveSessionId(null);
    setMessages([]);
    setThinkingMode('analytic');
    sendQuestion(
      `Transformă această decizie aprobată în proiectul potrivit și task-urile concrete cu responsabili și termene (generează planul spre aprobare): ${topic}\n\nRezumat decizie:\n${summary}`,
      false,
      true
    );
  }

  return {
    sendQuestion,
    convertDecisionToTasks,
  };
}

export type AskChat = ReturnType<typeof useAskChat>;
