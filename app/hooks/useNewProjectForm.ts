'use client';

import { useState } from 'react';
import type { DepartmentKey } from '../lib/pmp-types';

interface NewProjectFormInput {
  todayIso: string | null;
  onRefresh: () => Promise<void>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}

/** Formularul „Proiect Nou”; valorile rămân și după închiderea lui. */
export function useNewProjectForm({ todayIso, onRefresh, busy, setBusy }: NewProjectFormInput) {
  const [showNewProject, setShowNewProject] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projDept, setProjDept] = useState<DepartmentKey>('Tehnic');
  const [projOwnerId, setProjOwnerId] = useState<string | null>(null);
  const [projStart, setProjStart] = useState<string | null>(null);
  const [projDeadline, setProjDeadline] = useState<string | null>(null);
  const [projIsCoreTeam, setProjIsCoreTeam] = useState<boolean>(false);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!projTitle.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_project',
          title: projTitle.trim(),
          department: projDept,
          owner_id: projOwnerId,
          is_core_team: projIsCoreTeam,
          start_date: projStart || todayIso,
          deadline: projDeadline,
        }),
      });
      setProjTitle('');
      setProjStart(null);
      setProjDeadline(null);
      setShowNewProject(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return {
    showNewProject,
    setShowNewProject,
    projTitle,
    setProjTitle,
    projDept,
    setProjDept,
    projOwnerId,
    setProjOwnerId,
    projStart,
    setProjStart,
    projDeadline,
    setProjDeadline,
    projIsCoreTeam,
    setProjIsCoreTeam,
    handleCreateProject,
  };
}

export type NewProjectFormState = ReturnType<typeof useNewProjectForm>;
