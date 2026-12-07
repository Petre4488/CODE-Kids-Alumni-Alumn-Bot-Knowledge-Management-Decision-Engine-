'use client';

// Propunerile de notițe din chat și din rezumatele de decizie (salvare doar la confirmare).

import { useState } from 'react';
import type { Message } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';

export function useChatNotes(core: ChatCore) {
  const {
    setMessages,
    setDecisionSession,
  } = core;

  const [editingDecisionNoteId, setEditingDecisionNoteId] = useState<string | null>(null);

  // Notes & Approvals State
  const [savedNotes, setSavedNotes] = useState<Record<string, boolean>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [editingNoteMsgId, setEditingNoteMsgId] = useState<string | null>(null);

  // Notes helpers (inside component so state is in scope!)
  function updateNoteProposalText(msgId: string, nextText: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, noteProposal: nextText } : m))
    );
  }

  function openManualNoteForMessage(msg: Message) {
    const cleaned = msg.content.replace(/\*\*/g, '').trim();
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, noteProposal: cleaned } : m))
    );
    setEditingNoteMsgId(msg.id);
  }

  function updateDecisionFinalSummary(stepId: string, nextSummary: string) {
    setDecisionSession((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((st) =>
              st.id === stepId ? { ...st, finalSummary: nextSummary } : st
            ),
          }
        : null
    );
  }

  async function saveNote(targetId: string, noteContent: string) {
    if (savingNoteId || savedNotes[targetId]) return;
    setSavingNoteId(targetId);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: noteContent }),
      });
      if (res.ok) {
        setSavedNotes((prev) => ({ ...prev, [targetId]: true }));
        setEditingNoteMsgId(null);
        setEditingDecisionNoteId(null);
      }
    } finally {
      setSavingNoteId(null);
    }
  }

  return {
    editingDecisionNoteId,
    setEditingDecisionNoteId,
    savedNotes,
    savingNoteId,
    editingNoteMsgId,
    setEditingNoteMsgId,
    updateNoteProposalText,
    openManualNoteForMessage,
    updateDecisionFinalSummary,
    saveNote,
  };
}

export type ChatNotes = ReturnType<typeof useChatNotes>;
