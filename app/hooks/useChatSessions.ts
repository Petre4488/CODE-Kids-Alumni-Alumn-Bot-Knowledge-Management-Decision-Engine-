'use client';

// Istoricul conversațiilor salvate: deschidere, ștergere, redenumire.

import { useState } from 'react';
import type { Message, SavedSessionItem } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';

export function useChatSessions(core: ChatCore, compactDrawer: boolean) {
  const {
    setMessages,
    setDepartment,
    setDecisionMode,
    setThinkingMode,
    loading,
    setLoading,
    sessionsList,
    setSessionsList,
    activeSessionId,
    setActiveSessionId,
    setDecisionSession,
    setSessionStats,
    isSubmittingRef,
    startNewChat,
  } = core;

  const [sidebarOpen, setSidebarOpen] = useState(!compactDrawer);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  async function openSavedSession(sessionId: string) {
    if (loading || loadingSessionId) return;
    setLoadingSessionId(sessionId);
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      const data = await res.json();
      if (!res.ok || !data.session) return;

      const s = data.session;
      setActiveSessionId(s.id);
      setDepartment(s.department || '');
      setSessionStats({
        totalTokens: s.total_tokens || 0,
        totalCostUsd: Number(s.total_cost_usd || 0),
      });

      if (s.session_type === 'decision' && s.decision_state) {
        setDecisionSession(s.decision_state);
        setMessages([]);
        setDecisionMode(true);
        setThinkingMode('deep');
      } else {
        const restoredMsgs: Message[] = (data.messages || []).map(
          (m: {
            id: string;
            role: 'user' | 'assistant';
            content: string;
            metadata?: Record<string, unknown>;
          }) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            ...(m.metadata || {}),
          })
        );
        setMessages(restoredMsgs);
        setDecisionSession(null);
        setDecisionMode(false);
        setThinkingMode('rapid');
      }
    } finally {
      isSubmittingRef.current = false;
      setLoadingSessionId(null);
      setLoading(false);
    }
  }

  async function deleteSavedSession(e: React.MouseEvent, sessionId: string) {
    e.stopPropagation();
    const res = await fetch(`/api/sessions/${sessionId}`, { method: 'DELETE' });
    if (res.ok) {
      setSessionsList((prev) => prev.filter((item) => item.id !== sessionId));
      if (activeSessionId === sessionId) startNewChat();
    }
  }

  function startRenamingSession(e: React.MouseEvent, session: SavedSessionItem) {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  }

  async function saveRenamedSession(sessionId: string) {
    const trimmed = editingTitle.trim();
    setEditingSessionId(null);
    if (!trimmed) return;
    const current = sessionsList.find((item) => item.id === sessionId);
    if (!current || current.title === trimmed) return;

    const res = await fetch(`/api/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: trimmed }),
    });

    if (res.ok) {
      setSessionsList((prev) =>
        prev.map((item) => (item.id === sessionId ? { ...item, title: trimmed } : item))
      );
    }
  }

  return {
    sidebarOpen,
    setSidebarOpen,
    loadingSessionId,
    editingSessionId,
    setEditingSessionId,
    editingTitle,
    setEditingTitle,
    openSavedSession,
    deleteSavedSession,
    startRenamingSession,
    saveRenamedSession,
  };
}

export type ChatSessions = ReturnType<typeof useChatSessions>;
