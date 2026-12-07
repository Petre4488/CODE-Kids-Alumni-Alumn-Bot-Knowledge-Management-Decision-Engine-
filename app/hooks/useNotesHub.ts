'use client';

import { useState } from 'react';
import type { ExtractedActionProposal } from '../api/pmp/extract-actions/route';

export type NotesFilter = 'all' | 'postit' | 'project' | 'general';

/** Starea Hub-ului de notițe; stă în pagină ca ciorna și propunerile să rămână la schimbarea tab-ului. */
export function useNotesHub(reload: () => Promise<void>) {
  const [notesFilter, setNotesFilter] = useState<NotesFilter>('all');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState('Ședință Board');
  const [noteContent, setNoteContent] = useState('');
  const [noteAiMemory, setNoteAiMemory] = useState(true);
  const [noteDestination, setNoteDestination] = useState<'general' | 'postit' | 'project'>('general');
  const [noteTargetProjectId, setNoteTargetProjectId] = useState<string>('');
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editContent, setEditContent] = useState('');
  const [extractingNoteId, setExtractingNoteId] = useState<string | null>(null);
  const [noteProposals, setNoteProposals] = useState<Record<string, ExtractedActionProposal[]>>({});
  const [appliedProposalIds, setAppliedProposalIds] = useState<Record<string, boolean>>({});

  async function handleCreateUnifiedNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteContent.trim()) return;

    if (noteDestination === 'postit') {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_post_it',
          content: noteContent.trim(),
          color: 'amber',
        }),
      });
    } else if (noteDestination === 'project' && noteTargetProjectId) {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_project_note',
          project_id: noteTargetProjectId,
          content: noteContent.trim(),
          is_ai_memory: noteAiMemory,
        }),
      });
    } else {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_general_note',
          title: noteTitle.trim() || 'Notiță ședință',
          category: noteCategory,
          content: noteContent.trim(),
          is_ai_memory: noteAiMemory,
        }),
      });
    }

    setNoteTitle('');
    setNoteContent('');
    await reload();
  }

  async function saveEditedNote(
    kind: 'postit' | 'project' | 'general',
    id: string
  ) {
    if (!editContent.trim()) return;
    if (kind === 'postit') {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_post_it',
          id,
          content: editContent.trim(),
        }),
      });
    } else if (kind === 'project') {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_project_note',
          id,
          content: editContent.trim(),
        }),
      });
    } else {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_general_note',
          id,
          title: editTitle.trim() || 'Notiță',
          category: editCategory.trim() || 'Ședință',
          content: editContent.trim(),
        }),
      });
    }
    setEditingNoteKey(null);
    await reload();
  }

  async function deleteAnyNote(kind: 'postit' | 'project' | 'general', id: string) {
    const actionMap = {
      postit: 'delete_post_it',
      project: 'delete_project_note',
      general: 'delete_general_note',
    } as const;

    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: actionMap[kind], id }),
    });
    await reload();
  }

  async function toggleNoteMemory(
    noteType: 'general' | 'project',
    noteId: string,
    nextVal: boolean
  ) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_note_ai_memory',
        noteType,
        id: noteId,
        is_ai_memory: nextVal,
      }),
    });
    await reload();
  }

  async function handleExtractActions(noteId: string, title: string, content: string) {
    if (extractingNoteId) return;
    setExtractingNoteId(noteId);
    try {
      const res = await fetch('/api/pmp/extract-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          noteTitle: title,
          noteText: content,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.proposals)) {
        setNoteProposals((prev) => ({ ...prev, [noteId]: data.proposals }));
      } else {
        alert(`Nu am putut extrage acțiunile: ${data.error || 'răspuns neașteptat.'}`);
      }
    } catch {
      alert('Nu am putut extrage acțiunile: serverul nu răspunde.');
    } finally {
      setExtractingNoteId(null);
    }
  }

  async function applyExtractedProposal(prop: ExtractedActionProposal) {
    if (appliedProposalIds[prop.id]) return;

    let res: Response;
    if (
      prop.kind === 'update_project_progress' &&
      prop.project_id &&
      prop.new_progress !== undefined
    ) {
      res = await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_project',
          id: prop.project_id,
          progress: prop.new_progress,
        }),
      });
    } else {
      res = await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: prop.title,
          type: prop.kind === 'create_milestone' ? 'milestone' : 'task',
          department: prop.department,
          project_id: prop.project_id,
          assignee_id: prop.assignee_id,
          deadline: prop.deadline,
          is_my_task: prop.is_my_task,
        }),
      });
    }

    if (!res.ok) {
      const data: { error?: string } = await res.json().catch(() => ({}));
      alert(`Acțiunea nu s-a aplicat: ${data.error || 'eroare de server.'}`);
      return;
    }

    setAppliedProposalIds((prev) => ({ ...prev, [prop.id]: true }));
    await reload();
  }

  return {
    notesFilter,
    setNotesFilter,
    noteTitle,
    setNoteTitle,
    noteCategory,
    setNoteCategory,
    noteContent,
    setNoteContent,
    noteAiMemory,
    setNoteAiMemory,
    noteDestination,
    setNoteDestination,
    noteTargetProjectId,
    setNoteTargetProjectId,
    editingNoteKey,
    setEditingNoteKey,
    editTitle,
    setEditTitle,
    editCategory,
    setEditCategory,
    editContent,
    setEditContent,
    extractingNoteId,
    setExtractingNoteId,
    noteProposals,
    setNoteProposals,
    appliedProposalIds,
    setAppliedProposalIds,
    handleCreateUnifiedNote,
    saveEditedNote,
    deleteAnyNote,
    toggleNoteMemory,
    handleExtractActions,
    applyExtractedProposal,
  };
}

export type NotesHub = ReturnType<typeof useNotesHub>;
