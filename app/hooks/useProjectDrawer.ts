'use client';

import { useState } from 'react';
import type { DepartmentKey, Project } from '../lib/pmp-types';

interface ProjectDrawerInput {
  todayIso: string | null;
  onRefresh: () => Promise<void>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  projectMap: Map<string, Project>;
  setExpandedProjectIds: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

/** Starea panoului lateral de proiect; ciornele rămân și după închiderea lui. */
export function useProjectDrawer({
  todayIso,
  onRefresh,
  busy,
  setBusy,
  projectMap,
  setExpandedProjectIds,
}: ProjectDrawerInput) {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [drawerTitle, setDrawerTitle] = useState('');
  const [drawerDesc, setDrawerDesc] = useState('');
  const [drawerDept, setDrawerDept] = useState<DepartmentKey>('Tehnic');
  const [drawerOwnerId, setDrawerOwnerId] = useState<string | null>(null);
  const [drawerStatus, setDrawerStatus] = useState<Project['status']>('active');
  const [drawerIsCoreTeam, setDrawerIsCoreTeam] = useState(false);
  const [drawerNeedsPmSync, setDrawerNeedsPmSync] = useState(false);
  const [drawerBlockedByProjectId, setDrawerBlockedByProjectId] = useState<string | null>(null);
  const [drawerStart, setDrawerStart] = useState<string | null>(null);
  const [drawerDeadline, setDrawerDeadline] = useState<string | null>(null);
  const [drawerDetailsDirty, setDrawerDetailsDirty] = useState(false);

  // Creare task rapid direct în Project Side Drawer
  const [drawerAddingTask, setDrawerAddingTask] = useState(false);
  const [drawerNewTaskTitle, setDrawerNewTaskTitle] = useState('');
  const [drawerNewTaskType, setDrawerNewTaskType] = useState<'task' | 'milestone'>('task');
  const [drawerNewTaskAssignee, setDrawerNewTaskAssignee] = useState<string | null>(null);
  const [drawerNewTaskDeadline, setDrawerNewTaskDeadline] = useState<string | null>(null);

  // Notițe în Project Side Drawer
  const [drawerNoteText, setDrawerNoteText] = useState('');
  const [drawerNoteAiMem, setDrawerNoteAiMem] = useState(true);

  const selectedProject = selectedProjectId ? projectMap.get(selectedProjectId) || null : null;

  function openProjectDrawer(project: Project) {
    setSelectedProjectId(project.id);
    setDrawerTitle(project.title);
    setDrawerDesc(project.description || '');
    setDrawerDept(project.department);
    setDrawerOwnerId(project.owner_id);
    setDrawerStatus(project.status);
    setDrawerIsCoreTeam(Boolean(project.is_core_team));
    setDrawerNeedsPmSync(Boolean(project.needs_pm_sync));
    setDrawerBlockedByProjectId(project.blocked_by_project_id || null);
    setDrawerStart(project.start_date);
    setDrawerDeadline(project.deadline);
    setDrawerDetailsDirty(false);
    setDrawerAddingTask(false);
    setExpandedProjectIds((prev) => ({ ...prev, [project.id]: true }));
  }

  async function handleSaveProjectDrawer() {
    if (!selectedProject || !drawerTitle.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_project',
          id: selectedProject.id,
          title: drawerTitle.trim(),
          description: drawerDesc.trim() || null,
          department: drawerDept,
          owner_id: drawerOwnerId,
          status: drawerStatus,
          is_core_team: drawerIsCoreTeam,
          needs_pm_sync: drawerNeedsPmSync,
          blocked_by_project_id: drawerBlockedByProjectId,
          start_date: drawerStart,
          deadline: drawerDeadline,
        }),
      });
      setDrawerDetailsDirty(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteProject(projectId: string) {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_project', id: projectId }),
      });
      setSelectedProjectId(null);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDrawerTask(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !drawerNewTaskTitle.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: drawerNewTaskTitle.trim(),
          type: drawerNewTaskType,
          project_id: selectedProject.id,
          department: selectedProject.department,
          assignee_id: drawerNewTaskAssignee,
          start_date: todayIso,
          deadline: drawerNewTaskDeadline || selectedProject.deadline || todayIso,
          estimated_hours: 2,
          priority: 'medium',
        }),
      });
      setDrawerNewTaskTitle('');
      setDrawerNewTaskAssignee(null);
      setDrawerNewTaskDeadline(null);
      setDrawerAddingTask(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function addProjectNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProject || !drawerNoteText.trim() || busy) return;
    setBusy(true);
    try {
      await fetch('/api/pmp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_project_note',
          project_id: selectedProject.id,
          content: drawerNoteText.trim(),
          is_ai_memory: drawerNoteAiMem,
        }),
      });
      setDrawerNoteText('');
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return {
    selectedProject,
    setSelectedProjectId,
    drawerTitle,
    setDrawerTitle,
    drawerDesc,
    setDrawerDesc,
    drawerDept,
    setDrawerDept,
    drawerOwnerId,
    setDrawerOwnerId,
    drawerStatus,
    setDrawerStatus,
    drawerIsCoreTeam,
    setDrawerIsCoreTeam,
    drawerNeedsPmSync,
    setDrawerNeedsPmSync,
    drawerBlockedByProjectId,
    setDrawerBlockedByProjectId,
    drawerStart,
    setDrawerStart,
    drawerDeadline,
    setDrawerDeadline,
    drawerDetailsDirty,
    setDrawerDetailsDirty,
    drawerAddingTask,
    setDrawerAddingTask,
    drawerNewTaskTitle,
    setDrawerNewTaskTitle,
    drawerNewTaskType,
    setDrawerNewTaskType,
    drawerNewTaskAssignee,
    setDrawerNewTaskAssignee,
    drawerNewTaskDeadline,
    setDrawerNewTaskDeadline,
    drawerNoteText,
    setDrawerNoteText,
    drawerNoteAiMem,
    setDrawerNoteAiMem,
    openProjectDrawer,
    handleSaveProjectDrawer,
    handleDeleteProject,
    handleCreateDrawerTask,
    addProjectNote,
  };
}

export type ProjectDrawerState = ReturnType<typeof useProjectDrawer>;
