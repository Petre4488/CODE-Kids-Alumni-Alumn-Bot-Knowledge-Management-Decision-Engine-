'use client';

import { useState } from 'react';
import type { DepartmentKey } from '../lib/pmp-types';
import type { MainTab } from '../lib/ui-types';

/** Folderele din sidebar și filtrul pe care îl impun în „Toate Proiectele”. */
export function useWorkspaceNav(setActiveTab: (tab: MainTab) => void) {
  // Dia-style Folders state
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    CORE_TEAM: true,
    Tehnic: true,
    Board: true,
  });
  const [selectedDeptFolder, setSelectedDeptFolder] = useState<DepartmentKey | null>(null);
  const [selectedProjectNavId, setSelectedProjectNavId] = useState<string | null>(null);
  const [onlyCoreTeamNav, setOnlyCoreTeamNav] = useState<boolean>(false);

  function clearNavSelection() {
    setSelectedDeptFolder(null);
    setSelectedProjectNavId(null);
    setOnlyCoreTeamNav(false);
  }

  function navigateToDepartmentFolder(dept: DepartmentKey, projectId: string | null = null) {
    setOnlyCoreTeamNav(false);
    setSelectedDeptFolder(dept);
    setSelectedProjectNavId(projectId);
    setOpenFolders((prev) => ({ ...prev, [dept]: true }));
    setActiveTab('workspace');
  }

  function navigateToCoreTeamFolder(projectId: string | null = null) {
    setSelectedDeptFolder(null);
    setOnlyCoreTeamNav(true);
    setSelectedProjectNavId(projectId);
    setOpenFolders((prev) => ({ ...prev, CORE_TEAM: true }));
    setActiveTab('workspace');
  }

  return {
    openFolders,
    setOpenFolders,
    selectedDeptFolder,
    selectedProjectNavId,
    onlyCoreTeamNav,
    clearNavSelection,
    navigateToDepartmentFolder,
    navigateToCoreTeamFolder,
  };
}

export type WorkspaceNav = ReturnType<typeof useWorkspaceNav>;
