'use client';

import { useEffect, useState } from 'react';
import { AlumnBotView } from './components/AlumnBotView';
import { CrmExcelImportModal } from './components/CrmExcelImportModal';
import { CrmView } from './components/crm/CrmView';
import { DashboardView } from './components/DashboardView';
import { NotesView } from './components/notes/NotesView';
import { AiCopilotDrawer } from './components/shell/AiCopilotDrawer';
import { AppSidebar } from './components/shell/AppSidebar';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TasksView } from './components/TasksView';
import { WorkspaceView } from './components/WorkspaceView';
import { useCrmState } from './hooks/useCrmState';
import { useNotesHub } from './hooks/useNotesHub';
import { useOutlookSync } from './hooks/useOutlookSync';
import { usePmpData } from './hooks/usePmpData';
import { useWorkspaceNav } from './hooks/useWorkspaceNav';
import type { MainTab } from './lib/ui-types';

export default function AlumniCommandCenter() {
  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');

  const {
    people,
    projects,
    tasks,
    resources,
    events,
    partners,
    projectNotes,
    generalNotes,
    postItNotes,
    notifications,
    outlookConnected,
    outlookEvents,
    loadPmpData,
  } = usePmpData();
  const { syncingOutlook, openOutlookPopup, handleManualOutlookSync } =
    useOutlookSync(loadPmpData);
  const nav = useWorkspaceNav(setActiveTab);
  const crm = useCrmState(tasks, loadPmpData);
  const notesHub = useNotesHub(loadPmpData);

  // Modal Global Jira/Asana Task Detail
  const [activeTaskModalId, setActiveTaskModalId] = useState<string | null>(null);

  // AI Drawer & import
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [queuedAiPrompt, setQueuedAiPrompt] = useState<string | null>(null);
  const [excelModalOpen, setExcelModalOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAiDrawerOpen((prev) => !prev);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function triggerAskAi(prompt: string) {
    setQueuedAiPrompt(prompt);
    if (activeTab !== 'ai') {
      setAiDrawerOpen(true);
    }
  }

  const activeTaskModal = activeTaskModalId
    ? tasks.find((t) => t.id === activeTaskModalId) || null
    : null;

  const openRootTasksCount = tasks.filter(
    (t) => !t.parent_task_id && t.status !== 'done'
  ).length;

  const totalAllNotes = generalNotes.length + projectNotes.length + postItNotes.length;

  return (
    <div className="flex h-screen gap-2.5 overflow-hidden bg-[#0B0C0E] p-2.5 text-zinc-100">
      {/* ===================================================================== */}
      {/* DIA-STYLE FLOATING SIDEBAR (TASK-URI + CORE TEAM + FOLDERE DEPT)      */}
      {/* ===================================================================== */}
      <AppSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAiDrawer={() => setAiDrawerOpen(true)}
        openRootTasksCount={openRootTasksCount}
        totalAllNotes={totalAllNotes}
        projects={projects}
        nav={nav}
        outlookConnected={outlookConnected}
        syncingOutlook={syncingOutlook}
        handleManualOutlookSync={handleManualOutlookSync}
        openOutlookPopup={openOutlookPopup}
        onOpenImport={() => setExcelModalOpen(true)}
        notifications={notifications}
      />

      {/* ===================================================================== */}
      {/* MAIN FLOATING WORKSPACE SURFACE                                       */}
      {/* ===================================================================== */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#101115]">
        <div className="min-h-0 flex-1 overflow-y-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              people={people}
              projects={projects}
              tasks={tasks}
              postItNotes={postItNotes}
              onRefresh={loadPmpData}
              onAskAiStatus={triggerAskAi}
              onOpenTaskModal={(t) => setActiveTaskModalId(t.id)}
              onSelectDepartment={(dept) => nav.navigateToDepartmentFolder(dept, null)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              people={people}
              projects={projects}
              tasks={tasks}
              onRefresh={loadPmpData}
              onOpenTaskModal={(t) => setActiveTaskModalId(t.id)}
              onAskAiContext={triggerAskAi}
            />
          )}

          {activeTab === 'workspace' && (
            <WorkspaceView
              people={people}
              projects={projects}
              tasks={tasks}
              resources={resources}
              events={events}
              partners={partners}
              projectNotes={projectNotes}
              outlookEvents={outlookEvents}
              selectedDepartment={nav.selectedDeptFolder}
              selectedProjectFromNav={nav.selectedProjectNavId}
              onlyCoreTeamFromNav={nav.onlyCoreTeamNav}
              onClearNavSelection={nav.clearNavSelection}
              onRefresh={loadPmpData}
              onAskAiContext={triggerAskAi}
              onOpenTaskModal={(t) => setActiveTaskModalId(t.id)}
            />
          )}

          {activeTab === 'crm' && (
            <CrmView
              people={people}
              resources={resources}
              events={events}
              partners={partners}
              crm={crm}
              onOpenImport={() => setExcelModalOpen(true)}
            />
          )}

          {/* HUB CENTRAL NOTIȚE */}
          {activeTab === 'notes' && (
            <NotesView
              projects={projects}
              postItNotes={postItNotes}
              projectNotes={projectNotes}
              generalNotes={generalNotes}
              totalAllNotes={totalAllNotes}
              hub={notesHub}
            />
          )}

          {activeTab === 'ai' && (
            <AlumnBotView
              initialPrompt={queuedAiPrompt}
              onInitialPromptConsumed={() => setQueuedAiPrompt(null)}
              people={people}
              projects={projects}
              onDataMutated={loadPmpData}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}
        </div>
      </main>

      {/* JIRA / ASANA TASK DETAIL MODAL */}
      {activeTaskModal && (
        <TaskDetailModal
          // key: remontăm modalul la schimbarea task-ului (ex. click pe subtask),
          // altfel draft-ul din useState rămâne cel al task-ului anterior.
          key={activeTaskModal.id}
          task={activeTaskModal}
          allTasks={tasks}
          projects={projects}
          people={people}
          onClose={() => setActiveTaskModalId(null)}
          onRefresh={loadPmpData}
          onSelectTask={(next) => setActiveTaskModalId(next.id)}
        />
      )}

      {/* DIA-STYLE FLOATING AI COPILOT DRAWER */}
      {aiDrawerOpen && activeTab !== 'ai' && (
        <AiCopilotDrawer
          initialPrompt={queuedAiPrompt}
          onInitialPromptConsumed={() => setQueuedAiPrompt(null)}
          people={people}
          projects={projects}
          onDataMutated={loadPmpData}
          onNavigateTab={(t) => {
            setAiDrawerOpen(false);
            setActiveTab(t);
          }}
          onClose={() => setAiDrawerOpen(false)}
        />
      )}

      {/* EXCEL / GOOGLE SHEETS IMPORT MODAL */}
      {excelModalOpen && (
        <CrmExcelImportModal
          onClose={() => setExcelModalOpen(false)}
          onImported={loadPmpData}
        />
      )}
    </div>
  );
}
