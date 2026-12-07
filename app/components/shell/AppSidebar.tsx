'use client';

import { useState } from 'react';
import type { WorkspaceNav } from '../../hooks/useWorkspaceNav';
import type { AppNotification, Project } from '../../lib/pmp-types';
import type { MainTab } from '../../lib/ui-types';
import { SidebarDock } from './SidebarDock';
import { SidebarFolders } from './SidebarFolders';

interface AppSidebarProps {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  onOpenAiDrawer: () => void;
  openRootTasksCount: number;
  totalAllNotes: number;
  projects: Project[];
  nav: WorkspaceNav;
  outlookConnected: boolean;
  syncingOutlook: boolean;
  handleManualOutlookSync: () => void;
  openOutlookPopup: () => void;
  onOpenImport: () => void;
  notifications: AppNotification[];
}

export function AppSidebar({
  activeTab,
  setActiveTab,
  onOpenAiDrawer,
  openRootTasksCount,
  totalAllNotes,
  projects,
  nav,
  outlookConnected,
  syncingOutlook,
  handleManualOutlookSync,
  openOutlookPopup,
  onOpenImport,
  notifications,
}: AppSidebarProps) {
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { selectedDeptFolder, onlyCoreTeamNav, clearNavSelection } = nav;

  return (
    <aside
      className={`flex shrink-0 flex-col rounded-2xl border border-white/[0.07] bg-[#13151A] shadow-2xl transition-all duration-200 ${
        navCollapsed ? 'w-14' : 'w-60'
      }`}
    >
      <div className="flex h-12 items-center justify-between px-3.5">
        {!navCollapsed && (
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/[0.08] font-mono text-[11px] font-bold text-zinc-100">
              CK
            </div>
            <span className="text-xs font-semibold tracking-tight text-zinc-200">
              Alumni Command
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => setNavCollapsed((p) => !p)}
          className="rounded-lg p-1.5 text-xs text-zinc-500 transition hover:bg-white/[0.05] hover:text-zinc-200"
          title={navCollapsed ? 'Extinde sidebar' : 'Restrânge sidebar'}
        >
          {navCollapsed ? '»' : '«'}
        </button>
      </div>

      {/* Dia-style Command / Ask AI Trigger */}
      {!navCollapsed && activeTab !== 'ai' && (
        <div className="px-2.5 pb-2">
          <button
            type="button"
            onClick={onOpenAiDrawer}
            className="flex w-full items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs text-zinc-400 transition hover:border-white/[0.14] hover:bg-white/[0.05] hover:text-zinc-200"
          >
            <span className="flex items-center gap-2">
              <span className="text-emerald-400">✦</span>
              <span>Ask Alumn-Bot...</span>
            </span>
            <kbd className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Primary Navigation */}
      <div className="flex-1 space-y-4 overflow-y-auto px-2 py-1">
        <nav className="space-y-0.5">
          {[
            { id: 'dashboard', icon: '⌂', label: 'Acasă' },
            {
              id: 'tasks',
              icon: '✓',
              label: 'Task-uri',
              badge: openRootTasksCount > 0 ? openRootTasksCount : undefined,
            },
            { id: 'workspace', icon: '◫', label: 'Toate Proiectele' },
            { id: 'crm', icon: '◎', label: 'Oameni & CRM' },
            {
              id: 'notes',
              icon: '✎',
              label: 'Notițe',
              badge: totalAllNotes > 0 ? totalAllNotes : undefined,
            },
            { id: 'ai', icon: '✦', label: 'Alumn-Bot' },
          ].map((item) => {
            const isAllWorkspace =
              item.id === 'workspace' &&
              activeTab === 'workspace' &&
              !selectedDeptFolder &&
              !onlyCoreTeamNav;
            const isActive =
              item.id === 'workspace' ? isAllWorkspace : activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'workspace') {
                    clearNavSelection();
                  }
                  setActiveTab(item.id as MainTab);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-white/[0.09] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className="w-4 text-center text-sm opacity-80">{item.icon}</span>
                  {!navCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!navCollapsed && item.badge !== undefined && (
                  <span className="font-mono text-[10px] text-zinc-500">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {!navCollapsed && <SidebarFolders activeTab={activeTab} projects={projects} nav={nav} />}
      </div>

      {/* Bottom Utility Dock */}
      <div className="space-y-1 border-t border-white/[0.06] p-2">
        {!navCollapsed ? (
          <SidebarDock
            outlookConnected={outlookConnected}
            syncingOutlook={syncingOutlook}
            handleManualOutlookSync={handleManualOutlookSync}
            openOutlookPopup={openOutlookPopup}
            onOpenImport={onOpenImport}
            notifications={notifications}
            notifOpen={notifOpen}
            setNotifOpen={setNotifOpen}
          />
        ) : (
          <button
            type="button"
            onClick={onOpenAiDrawer}
            className="flex w-full justify-center rounded-xl py-2 text-xs text-emerald-400 hover:bg-white/[0.05]"
            title="Ask Alumn-Bot"
          >
            ✦
          </button>
        )}
      </div>
    </aside>
  );
}
