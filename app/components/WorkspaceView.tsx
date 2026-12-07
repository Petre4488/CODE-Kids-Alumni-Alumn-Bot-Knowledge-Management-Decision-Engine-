'use client';

import { useEffect, useMemo, useState } from 'react';
import { useInfiniteCalendar } from '../hooks/useInfiniteCalendar';
import { useInfiniteTimeline } from '../hooks/useInfiniteTimeline';
import { useNewProjectForm } from '../hooks/useNewProjectForm';
import { useProjectDrawer } from '../hooks/useProjectDrawer';
import { useTimelineTaskForms } from '../hooks/useTimelineTaskForms';
import { useWorkspaceFilters } from '../hooks/useWorkspaceFilters';
import type { OutlookCalendarEvent } from '../lib/outlook-graph';
import {
  DepartmentKey,
  EventItem,
  PartnerItem,
  Person,
  Project,
  ProjectNote,
  ResourceItem,
  TaskItem,
} from '../lib/pmp-types';
import { CalendarView } from './workspace/CalendarView';
import { DatabaseView } from './workspace/DatabaseView';
import { ProjectDrawer } from './workspace/drawer/ProjectDrawer';
import { GanttView } from './workspace/gantt/GanttView';
import type { GanttContext } from './workspace/gantt/types';
import { KanbanView } from './workspace/KanbanView';
import { NewProjectForm } from './workspace/NewProjectForm';
import type { WorkspaceMode } from './workspace/types';
import { WorkspaceHeader } from './workspace/WorkspaceHeader';

interface WorkspaceViewProps {
  people: Person[];
  projects: Project[];
  tasks: TaskItem[];
  resources: ResourceItem[];
  events: EventItem[];
  partners: PartnerItem[];
  projectNotes: ProjectNote[];
  outlookEvents?: OutlookCalendarEvent[];
  selectedDepartment?: DepartmentKey | null;
  selectedProjectFromNav?: string | null;
  onlyCoreTeamFromNav?: boolean;
  onClearNavSelection?: () => void;
  onRefresh: () => Promise<void>;
  onAskAiContext: (prompt: string) => void;
  onOpenTaskModal: (task: TaskItem) => void;
}

export function WorkspaceView({
  people,
  projects,
  tasks,
  projectNotes,
  outlookEvents = [],
  selectedDepartment = null,
  selectedProjectFromNav = null,
  onlyCoreTeamFromNav = false,
  onClearNavSelection,
  onRefresh,
  onAskAiContext,
  onOpenTaskModal,
}: WorkspaceViewProps) {
  const [viewMode, setViewMode] = useState<WorkspaceMode>('gantt');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLoadHeatmap, setShowLoadHeatmap] = useState(false);
  const [todayIso, setTodayIso] = useState<string | null>(null);

  const [expandedProjectIds, setExpandedProjectIds] = useState<Record<string, boolean>>({});
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [standaloneExpanded, setStandaloneExpanded] = useState<boolean>(true);
  const [inspectedColKey, setInspectedColKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const filters = useWorkspaceFilters({
    projects,
    tasks,
    selectedDepartment,
    selectedProjectFromNav,
  });
  const { scopeFilter, setScopeFilter, visibleProjects, visibleTasks } = filters;

  const timeline = useInfiniteTimeline(todayIso, viewMode);
  const calendar = useInfiniteCalendar(todayIso, viewMode);

  const formInput = { todayIso, onRefresh, busy, setBusy };
  const newProject = useNewProjectForm(formInput);
  const taskForms = useTimelineTaskForms({ ...formInput, scopeFilter });
  const drawer = useProjectDrawer({ ...formInput, projectMap, setExpandedProjectIds });
  const { selectedProject, openProjectDrawer } = drawer;
  const { setProjDept, setProjIsCoreTeam, setShowNewProject } = newProject;
  const { setAdhocDept } = taskForms;

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (selectedDepartment) {
      setProjDept(selectedDepartment);
      setAdhocDept(selectedDepartment);
    }
  }, [selectedDepartment, setProjDept, setAdhocDept]);

  useEffect(() => {
    if (onlyCoreTeamFromNav) {
      setScopeFilter('core_team');
      setProjIsCoreTeam(true);
    } else if (!selectedDepartment && !selectedProjectFromNav) {
      setScopeFilter('all');
    }
  }, [
    onlyCoreTeamFromNav,
    selectedDepartment,
    selectedProjectFromNav,
    setScopeFilter,
    setProjIsCoreTeam,
  ]);

  useEffect(() => {
    if (selectedProjectFromNav) {
      setExpandedProjectIds((prev) => ({ ...prev, [selectedProjectFromNav]: true }));
      const p = projects.find((item) => item.id === selectedProjectFromNav);
      if (p) openProjectDrawer(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProjectFromNav]);

  useEffect(() => {
    if (projects.length > 0 && Object.keys(expandedProjectIds).length === 0) {
      const initial: Record<string, boolean> = {};
      projects.forEach((p) => {
        initial[p.id] = true;
      });
      setExpandedProjectIds(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length]);

  const activeNavProject = selectedProjectFromNav
    ? projectMap.get(selectedProjectFromNav) || null
    : null;

  const gantt: GanttContext = {
    timeline,
    forms: taskForms,
    people,
    tasks,
    visibleTasks,
    personMap,
    projectMap,
    taskMap,
    expandedProjectIds,
    setExpandedProjectIds,
    expandedTaskIds,
    setExpandedTaskIds,
    openProjectDrawer,
    onOpenTaskModal,
    onRefresh,
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-40 flex flex-col bg-[#101115] text-zinc-100'
          : 'flex h-full flex-col bg-[#101115]'
      }
    >
      {/* SINGLE UNIFIED ASANA-STYLE WORKSPACE HEADER */}
      <WorkspaceHeader
        people={people}
        projects={projects}
        tasks={tasks}
        personMap={personMap}
        todayIso={todayIso}
        selectedDepartment={selectedDepartment}
        selectedProjectFromNav={selectedProjectFromNav}
        onlyCoreTeamFromNav={onlyCoreTeamFromNav}
        activeNavProject={activeNavProject}
        onClearNavSelection={onClearNavSelection}
        onRefresh={onRefresh}
        viewMode={viewMode}
        setViewMode={setViewMode}
        filters={filters}
        timeline={timeline}
        showLoadHeatmap={showLoadHeatmap}
        setShowLoadHeatmap={setShowLoadHeatmap}
        onToggleNewProject={() => setShowNewProject((p) => !p)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
      />

      {/* FORMULAR PROIECT NOU */}
      {newProject.showNewProject && (
        <NewProjectForm form={newProject} people={people} tasks={tasks} onRefresh={onRefresh} />
      )}

      {/* 1. MASTER TIMELINE INFINIT (SCROLL ORIZONTAL CONTINUU + PREP SHADOWS) */}
      {viewMode === 'gantt' && (
        <GanttView
          gantt={gantt}
          filters={filters}
          selectedProjectFromNav={selectedProjectFromNav}
          showLoadHeatmap={showLoadHeatmap}
          inspectedColKey={inspectedColKey}
          setInspectedColKey={setInspectedColKey}
          standaloneExpanded={standaloneExpanded}
          setStandaloneExpanded={setStandaloneExpanded}
        />
      )}

      {/* 2. KANBAN BOARD */}
      {viewMode === 'kanban' && (
        <KanbanView
          visibleTasks={visibleTasks}
          personMap={personMap}
          projectMap={projectMap}
          onOpenTaskModal={onOpenTaskModal}
          onRefresh={onRefresh}
          draggedTaskId={draggedTaskId}
          setDraggedTaskId={setDraggedTaskId}
        />
      )}

      {/* 3. CALENDAR VIEW CONTINUU (INFINITE VERTICAL SCROLL PE LUNI & ANI) */}
      {viewMode === 'calendar' && (
        <CalendarView
          calendar={calendar}
          todayIso={todayIso}
          visibleTasks={visibleTasks}
          visibleProjects={visibleProjects}
          outlookEvents={outlookEvents}
          openProjectDrawer={openProjectDrawer}
          onOpenTaskModal={onOpenTaskModal}
        />
      )}

      {/* 4. LIST / TABLE VIEW */}
      {viewMode === 'database' && (
        <DatabaseView
          visibleTasks={visibleTasks}
          personMap={personMap}
          projectMap={projectMap}
          onOpenTaskModal={onOpenTaskModal}
        />
      )}

      {/* PROJECT DETAIL SIDE DRAWER */}
      {selectedProject && (
        <ProjectDrawer
          drawer={drawer}
          project={selectedProject}
          people={people}
          projects={projects}
          tasks={tasks}
          projectNotes={projectNotes}
          personMap={personMap}
          taskMap={taskMap}
          busy={busy}
          onAskAiContext={onAskAiContext}
          onOpenTaskModal={onOpenTaskModal}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}
