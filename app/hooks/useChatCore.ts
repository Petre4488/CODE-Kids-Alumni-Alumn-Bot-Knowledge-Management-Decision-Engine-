'use client';

// Starea comună a chat-ului Alumn-Bot: mesaje, prompt, moduri, sesiunea activă, sesiunea de decizie
// și statisticile de cost. Celelalte hook-uri de chat o primesc ca parametru la fiecare render.

import { useEffect, useRef, useState } from 'react';
import { ThinkingMode } from '../lib/model-router';
import type { DecisionSession, Message, SavedSessionItem } from '../components/alumnbot/types';

export function useChatCore() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [department, setDepartment] = useState<string>('');
  const [webMode, setWebMode] = useState(false);
  const [decisionMode, setDecisionMode] = useState(false);
  const [thinkingMode, setThinkingMode] = useState<ThinkingMode>('rapid');
  const [autoEscalate, setAutoEscalate] = useState<boolean>(true);
  const [maxIterations, setMaxIterations] = useState<number>(3);
  const [loading, setLoading] = useState(false);
  const [sessionsList, setSessionsList] = useState<SavedSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [decisionSession, setDecisionSession] = useState<DecisionSession | null>(null);
  const [stepFeedbackInput, setStepFeedbackInput] = useState('');

  // Usage Stats
  const [sessionStats, setSessionStats] = useState({ totalTokens: 0, totalCostUsd: 0 });
  const [allTimeStats, setAllTimeStats] = useState({
    totalTokens: 0,
    totalCostUsd: 0,
    totalPrompts: 0,
  });

  const isSubmittingRef = useRef(false);

  useEffect(() => {
    fetch('/api/ask')
      .then((res) => res.json())
      .then((data) => {
        if (data.allTime) setAllTimeStats(data.allTime);
      })
      .catch(() => {});

    fetch('/api/sessions')
      .then((res) => res.json())
      .then((data) => {
        if (data.sessions) setSessionsList(data.sessions);
      })
      .catch(() => {});
  }, []);

  function startNewChat() {
    setActiveSessionId(null);
    setMessages([]);
    setDecisionSession(null);
    setDecisionMode(false);
    setThinkingMode('rapid');
    setSessionStats({ totalTokens: 0, totalCostUsd: 0 });
  }

  function upsertSidebarSession(updated: SavedSessionItem) {
    setSessionsList((prev) => [updated, ...prev.filter((item) => item.id !== updated.id)]);
  }

  function toggleDecisionMode() {
    setDecisionMode((prev) => {
      const next = !prev;
      setThinkingMode(next ? 'deep' : 'rapid');
      return next;
    });
  }

  return {
    messages,
    setMessages,
    input,
    setInput,
    department,
    setDepartment,
    webMode,
    setWebMode,
    decisionMode,
    setDecisionMode,
    thinkingMode,
    setThinkingMode,
    autoEscalate,
    setAutoEscalate,
    maxIterations,
    setMaxIterations,
    loading,
    setLoading,
    sessionsList,
    setSessionsList,
    activeSessionId,
    setActiveSessionId,
    decisionSession,
    setDecisionSession,
    stepFeedbackInput,
    setStepFeedbackInput,
    sessionStats,
    setSessionStats,
    allTimeStats,
    setAllTimeStats,
    isSubmittingRef,
    startNewChat,
    upsertSidebarSession,
    toggleDecisionMode,
  };
}

export type ChatCore = ReturnType<typeof useChatCore>;
