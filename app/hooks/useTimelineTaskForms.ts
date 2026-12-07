'use client';

import { useState } from 'react';
import type { ScopeFilter } from '../components/workspace/types';
import type { DepartmentKey, Project } from '../lib/pmp-types';

interface TimelineTaskFormsInput {
  todayIso: string | null;
  onRefresh: () => Promise<void>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  scopeFilter: ScopeFilter;
}

/** Formularele inline din Timeline: task sub un proiect și task ad-hoc. */
export function useTimelineTaskForms({
  todayIso,
  onRefresh,
  busy,
  setBusy,
  scopeFilter,
}: TimelineTaskFormsInput) {
  const [inlineProjectId, setInlineProjectId] = useState<string | null>(null);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [inlineTaskType, setInlineTaskType] = useState<'task' | 'milestone'>('task');
  const [inlineAssigneeId, setInlineAssigneeId] = useState<string | null>(null);
  const [inlineStart, setInlineStart] = useState<string | null>(null);
  const [inlineEnd, setInlineEnd] = useState<string | null>(null);

  const [inlineAdhocOpen, setInlineAdhocOpen] = useState(false);
  const [adhocTitle, setAdhocTitle] = useState('');
  const [adhocDept, setAdhocDept] = useState<DepartmentKey>('Board');
  const [adhocAssigneeId, setAdhocAssigneeId] = useState<string | null>(null);
  const [adhocStart, setAdhocStart] = useState<string | null>(null);
  const [adhocEnd, setAdhocEnd] = useState<string | null>(null);

  async function handleCreateInlineTask(e: React.FormEvent, proj: Project) {
    e.preventDefault();
    if (!inlineTaskTitle.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: inlineTaskTitle.trim(),
          type: inlineTaskType,
          project_id: proj.id,
          department: proj.department,
          assignee_id: inlineAssigneeId,
          start_date: inlineStart || todayIso,
          deadline: inlineEnd || inlineStart || todayIso,
          estimated_hours: 2,
          priority: 'medium',
        }),
      });
      setInlineTaskTitle('');
      setInlineAssigneeId(null);
      setInlineStart(null);
      setInlineEnd(null);
      setInlineProjectId(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateAdhocTask(e: React.FormEvent) {
    e.preventDefault();
    if (!adhocTitle.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: adhocTitle.trim(),
          type: 'task',
          project_id: null,
          department: adhocDept,
          assignee_id: adhocAssigneeId,
          is_my_task: scopeFilter === 'core_team',
          start_date: adhocStart || todayIso,
          deadline: adhocEnd || adhocStart || todayIso,
          estimated_hours: 2,
          priority: 'medium',
        }),
      });
      setAdhocTitle('');
      setAdhocAssigneeId(null);
      setAdhocStart(null);
      setAdhocEnd(null);
      setInlineAdhocOpen(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return {
    inlineProjectId,
    setInlineProjectId,
    inlineTaskTitle,
    setInlineTaskTitle,
    inlineTaskType,
    setInlineTaskType,
    inlineAssigneeId,
    setInlineAssigneeId,
    inlineStart,
    setInlineStart,
    inlineEnd,
    setInlineEnd,
    inlineAdhocOpen,
    setInlineAdhocOpen,
    adhocTitle,
    setAdhocTitle,
    adhocDept,
    setAdhocDept,
    adhocAssigneeId,
    setAdhocAssigneeId,
    adhocStart,
    setAdhocStart,
    adhocEnd,
    setAdhocEnd,
    handleCreateInlineTask,
    handleCreateAdhocTask,
  };
}

export type TimelineTaskForms = ReturnType<typeof useTimelineTaskForms>;
