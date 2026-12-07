'use client';

// Planurile de acțiune propuse de AI: editare locală și aprobare (execute_ai_plan).

import { useState } from 'react';
import type { AiActionPlan, AiProposedTask } from '../lib/ai-types';
import type { Message } from '../components/alumnbot/types';
import type { ChatCore } from './useChatCore';

export function useActionPlans(core: ChatCore, onDataMutated?: () => Promise<void>) {
  const {
    setMessages,
  } = core;

  const [approvingMsgId, setApprovingMsgId] = useState<string | null>(null);

  // PMP Action Plan helpers
  function updateMessagePlan(
    msgId: string,
    updater: (plan: AiActionPlan) => AiActionPlan
  ) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.actionPlan ? { ...m, actionPlan: updater(m.actionPlan) } : m
      )
    );
  }

  function updatePlanTask(
    msgId: string,
    taskId: string,
    patch: Partial<AiProposedTask>
  ) {
    updateMessagePlan(msgId, (plan) => ({
      ...plan,
      tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));
  }

  async function handleApprovePlan(msg: Message) {
    if (!msg.actionPlan || approvingMsgId) return;
    const selectedTasks = msg.actionPlan.tasks.filter((t) => t.selected);
    if (selectedTasks.length === 0 && msg.actionPlan.project.mode !== 'new') return;

    setApprovingMsgId(msg.id);
    try {
      const res = await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'execute_ai_plan',
          project: msg.actionPlan.project,
          tasks: selectedTasks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Eroare la salvarea planului.');
        return;
      }

      await onDataMutated?.();

      const parts: string[] = [];
      if (data.createdProjectTitle) parts.push(`proiectul „${data.createdProjectTitle}”`);
      if (data.createdTasksCount > 0) parts.push(`${data.createdTasksCount} task-uri`);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                planApproved: true,
                planResultText: `✓ Creat: ${parts.join(' + ')}`,
              }
            : m
        )
      );
    } finally {
      setApprovingMsgId(null);
    }
  }

  return {
    approvingMsgId,
    updateMessagePlan,
    updatePlanTask,
    handleApprovePlan,
  };
}

export type ActionPlans = ReturnType<typeof useActionPlans>;
