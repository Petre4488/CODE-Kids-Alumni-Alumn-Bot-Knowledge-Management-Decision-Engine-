'use client';

import type { WorkspaceNav } from '../../hooks/useWorkspaceNav';
import { DEPARTMENTS, DepartmentKey, Project } from '../../lib/pmp-types';
import type { MainTab } from '../../lib/ui-types';

const DEPT_FOLDER_ORDER: DepartmentKey[] = [
  'Tehnic',
  'Comunicare',
  'Comunitati',
  'Coordonare Judeteana',
  'Board',
];

interface SidebarFoldersProps {
  activeTab: MainTab;
  projects: Project[];
  nav: WorkspaceNav;
}

export function SidebarFolders({ activeTab, projects, nav }: SidebarFoldersProps) {
  const {
    openFolders,
    setOpenFolders,
    selectedDeptFolder,
    selectedProjectNavId,
    onlyCoreTeamNav,
    navigateToDepartmentFolder,
    navigateToCoreTeamFolder,
  } = nav;
  const coreTeamProjects = projects.filter((p) => p.is_core_team && p.status !== 'completed');

  return (
    <>
      <div className="space-y-1">
        <div
          className={`flex items-center justify-between rounded-xl px-2 py-1.5 text-xs transition ${
            activeTab === 'workspace' && onlyCoreTeamNav && !selectedProjectNavId
              ? 'bg-amber-500/15 font-medium text-amber-200'
              : 'text-amber-300/80 hover:bg-white/[0.04] hover:text-amber-200'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setOpenFolders((prev) => ({
                  ...prev,
                  CORE_TEAM: !prev.CORE_TEAM,
                }))
              }
              className="rounded p-0.5 text-[10px] opacity-70 hover:opacity-100"
            >
              {openFolders.CORE_TEAM ? '▾' : '▸'}
            </button>
            <button
              type="button"
              onClick={() => navigateToCoreTeamFolder(null)}
              className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
            >
              <span>✦</span>
              <span className="truncate">Core Team</span>
            </button>
          </div>
          {coreTeamProjects.length > 0 && (
            <span className="font-mono text-[10px] text-amber-300/60">
              {coreTeamProjects.length}
            </span>
          )}
        </div>

        {openFolders.CORE_TEAM && coreTeamProjects.length > 0 && (
          <div className="ml-4 space-y-0.5 border-l border-amber-500/20 pl-2.5">
            {coreTeamProjects.map((proj) => (
              <button
                key={`core-${proj.id}`}
                type="button"
                onClick={() => navigateToCoreTeamFolder(proj.id)}
                className={`flex w-full items-center justify-between gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] transition ${
                  activeTab === 'workspace' && selectedProjectNavId === proj.id
                    ? 'bg-amber-500/15 font-medium text-amber-200'
                    : 'text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200'
                }`}
              >
                <span className="truncate">{proj.title}</span>
                <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                  {proj.progress}%
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1 pt-1">
        <div className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
          Departamente
        </div>

        <div className="space-y-0.5">
          {DEPT_FOLDER_ORDER.map((deptKey) => {
            const meta = DEPARTMENTS[deptKey];
            const deptProjects = projects.filter(
              (p) => p.department === deptKey && p.status !== 'completed'
            );
            const isFolderOpen = Boolean(openFolders[deptKey]);
            const isDeptSelected =
              activeTab === 'workspace' &&
              selectedDeptFolder === deptKey &&
              !selectedProjectNavId;

            return (
              <div key={deptKey}>
                <div
                  className={`group flex items-center justify-between rounded-xl px-2 py-1.5 text-xs transition ${
                    isDeptSelected
                      ? 'bg-white/[0.09] font-medium text-white'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenFolders((prev) => ({
                          ...prev,
                          [deptKey]: !prev[deptKey],
                        }));
                      }}
                      className="rounded p-0.5 text-[10px] text-zinc-500 hover:text-zinc-200"
                    >
                      {isFolderOpen ? '▾' : '▸'}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateToDepartmentFolder(deptKey, null)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotBg}`}
                      />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  </div>

                  {deptProjects.length > 0 && (
                    <span className="font-mono text-[10px] text-zinc-600">
                      {deptProjects.length}
                    </span>
                  )}
                </div>

                {isFolderOpen && deptProjects.length > 0 && (
                  <div className="ml-4 mt-0.5 space-y-0.5 border-l border-white/[0.06] pl-2.5">
                    {deptProjects.map((proj) => {
                      const isProjActive =
                        activeTab === 'workspace' && selectedProjectNavId === proj.id;
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => navigateToDepartmentFolder(deptKey, proj.id)}
                          className={`flex w-full items-center justify-between gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] transition ${
                            isProjActive
                              ? 'bg-white/[0.08] font-medium text-white'
                              : 'text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-300'
                          }`}
                        >
                          <span className="truncate">
                            {proj.is_core_team ? '✦ ' : ''}
                            {proj.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                            {proj.progress}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
