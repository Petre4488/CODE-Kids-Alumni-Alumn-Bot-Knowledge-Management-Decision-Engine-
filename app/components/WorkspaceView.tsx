'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DEPARTMENTS,
  DepartmentKey,
  EventItem,
  PRIORITY_META,
  PartnerItem,
  Person,
  Project,
  ProjectNote,
  ResourceItem,
  TaskItem,
} from '../lib/pmp-types';
import type { OutlookCalendarEvent } from '../lib/outlook-graph';
import { exportGanttDocument } from '../lib/gantt-export/export';
import type { GanttExportRange, GanttExportTheme } from '../lib/gantt-export/types';
import { AlumniSearchPicker } from './controls/AlumniSearchPicker';
import { CalendarRangePicker } from './controls/CalendarRangePicker';

type WorkspaceMode = 'gantt' | 'kanban' | 'calendar' | 'database';
type ZoomScale = 'day' | 'week' | 'month' | 'year';
type ScopeFilter = 'all' | 'core_team' | 'alumni';

interface TimelineColumn {
  key: string;
  label: string;
  subLabel?: string;
  yearTag?: string;
  isYearStart?: boolean;
  startIso: string;
  endIso: string;
  isCurrent: boolean;
  isWeekend: boolean;
}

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

const KANBAN_COLUMNS: {
  id: TaskItem['status'];
  label: string;
  dot: string;
}[] = [
  { id: 'todo', label: 'To Do', dot: 'bg-zinc-500' },
  { id: 'in_progress', label: 'In Progress', dot: 'bg-sky-400' },
  { id: 'waiting_review', label: 'Waiting Review', dot: 'bg-amber-400' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-400' },
];

const MONTHS_SHORT = [
  'Ian',
  'Feb',
  'Mar',
  'Apr',
  'Mai',
  'Iun',
  'Iul',
  'Aug',
  'Sep',
  'Oct',
  'Noi',
  'Dec',
];

const MONTHS_FULL = [
  'Ianuarie',
  'Februarie',
  'Martie',
  'Aprilie',
  'Mai',
  'Iunie',
  'Iulie',
  'August',
  'Septembrie',
  'Octombrie',
  'Noiembrie',
  'Decembrie',
];

const LEFT_COL_WIDTH = 310;

const ZOOM_CONFIG: Record<
  ZoomScale,
  { colWidth: number; initPast: number; initFuture: number; stepUnits: number }
> = {
  day: { colWidth: 64, initPast: 14, initFuture: 75, stepUnits: 30 },
  week: { colWidth: 42, initPast: 21, initFuture: 120, stepUnits: 45 },
  month: { colWidth: 96, initPast: 8, initFuture: 48, stepUnits: 20 },
  year: { colWidth: 112, initPast: 4, initFuture: 26, stepUnits: 12 },
};

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDays(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

function isWeekendIso(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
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
  const [zoomScale, setZoomScale] = useState<ZoomScale>('year');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showLoadHeatmap, setShowLoadHeatmap] = useState(false);

  // Popover Filtre & Export PDF/SVG
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const exportPopoverRef = useRef<HTMLDivElement>(null);
  const [exportTheme, setExportTheme] = useState<GanttExportTheme>('light');
  const [exportRange, setExportRange] = useState<GanttExportRange>('auto');
  const [exportIncludeTasks, setExportIncludeTasks] = useState<boolean>(true);

  const [filterDept, setFilterDept] = useState<string>('');
  const [filterProject, setFilterProject] = useState<string>('');
  const [filterAssignee, setFilterAssignee] = useState<string>('');
  const [onlyMine, setOnlyMine] = useState<boolean>(false);

  // Infinite Timeline Window State
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [timelineRange, setTimelineRange] = useState<{ past: number; future: number }>({
    past: ZOOM_CONFIG.year.initPast,
    future: ZOOM_CONFIG.year.initFuture,
  });
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const pendingTimelineScrollDeltaRef = useRef<number>(0);
  const timelineExtendLockRef = useRef<number>(0);
  const shouldScrollToTodayRef = useRef<boolean>(true);

  // Infinite Vertical Calendar State (offset în luni față de luna curentă)
  const [calRange, setCalRange] = useState<{ startOffset: number; endOffset: number }>({
    startOffset: -2,
    endOffset: 11,
  });
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const pendingCalPrependHeightRef = useRef<number | null>(null);
  const calExtendLockRef = useRef<number>(0);
  const calInitialScrollDoneRef = useRef<boolean>(false);

  const [expandedProjectIds, setExpandedProjectIds] = useState<Record<string, boolean>>({});
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [standaloneExpanded, setStandaloneExpanded] = useState<boolean>(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [inspectedColKey, setInspectedColKey] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Creare inline task direct sub un proiect în Timeline
  const [inlineProjectId, setInlineProjectId] = useState<string | null>(null);
  const [inlineTaskTitle, setInlineTaskTitle] = useState('');
  const [inlineTaskType, setInlineTaskType] = useState<'task' | 'milestone'>('task');
  const [inlineAssigneeId, setInlineAssigneeId] = useState<string | null>(null);
  const [inlineStart, setInlineStart] = useState<string | null>(null);
  const [inlineEnd, setInlineEnd] = useState<string | null>(null);

  // Creare inline task ad-hoc (fără proiect) în Timeline
  const [inlineAdhocOpen, setInlineAdhocOpen] = useState(false);
  const [adhocTitle, setAdhocTitle] = useState('');
  const [adhocDept, setAdhocDept] = useState<DepartmentKey>('Board');
  const [adhocAssigneeId, setAdhocAssigneeId] = useState<string | null>(null);
  const [adhocStart, setAdhocStart] = useState<string | null>(null);
  const [adhocEnd, setAdhocEnd] = useState<string | null>(null);

  // Formular Proiect Nou
  const [showNewProject, setShowNewProject] = useState(false);
  const [projTitle, setProjTitle] = useState('');
  const [projDept, setProjDept] = useState<DepartmentKey>('Tehnic');
  const [projOwnerId, setProjOwnerId] = useState<string | null>(null);
  const [projStart, setProjStart] = useState<string | null>(null);
  const [projDeadline, setProjDeadline] = useState<string | null>(null);
  const [projIsCoreTeam, setProjIsCoreTeam] = useState<boolean>(false);

  // State-uri pentru Project Side Drawer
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
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
      if (
        filterPopoverRef.current &&
        !filterPopoverRef.current.contains(e.target as Node)
      ) {
        setFiltersOpen(false);
      }
      if (
        exportPopoverRef.current &&
        !exportPopoverRef.current.contains(e.target as Node)
      ) {
        setExportOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  useEffect(() => {
    if (selectedDepartment) {
      setProjDept(selectedDepartment);
      setAdhocDept(selectedDepartment);
    }
  }, [selectedDepartment]);

  useEffect(() => {
    if (onlyCoreTeamFromNav) {
      setScopeFilter('core_team');
      setProjIsCoreTeam(true);
    } else if (!selectedDepartment && !selectedProjectFromNav) {
      setScopeFilter('all');
    }
  }, [onlyCoreTeamFromNav, selectedDepartment, selectedProjectFromNav]);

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

  const personMap = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const effectiveDept = selectedDepartment || filterDept;
  const effectiveProject = selectedProjectFromNav || filterProject;

  const activeFiltersCount = [
    !selectedDepartment && filterDept,
    !selectedProjectFromNav && filterProject,
    filterAssignee,
    onlyMine ? 'mine' : '',
  ].filter(Boolean).length;

  const colWidth = ZOOM_CONFIG[zoomScale].colWidth;

  // =========================================================================
  // INFINITE ROLLING TIMELINE COLUMNS (FĂRĂ LIMITĂ DE AN FIX)
  // =========================================================================
  const timelineCols = useMemo<TimelineColumn[]>(() => {
    if (!todayIso) return [];
    const total = timelineRange.past + timelineRange.future + 1;

    if (zoomScale === 'day' || zoomScale === 'week') {
      const startAnchor = addDays(todayIso, -timelineRange.past);
      return Array.from({ length: total }, (_, i) => {
        const d = addDays(startAnchor, i);
        const dayNum = d.slice(8, 10);
        const monthIdx = Number(d.slice(5, 7)) - 1;
        const yearStr = d.slice(0, 4);
        const isJanFirst = dayNum === '01' && monthIdx === 0;
        return {
          key: d,
          label:
            zoomScale === 'day'
              ? `${dayNum} ${MONTHS_SHORT[monthIdx]}`
              : dayNum,
          subLabel:
            d === todayIso
              ? 'Azi'
              : dayNum === '01' || i === 0
                ? `${MONTHS_SHORT[monthIdx]} ${yearStr.slice(2)}`
                : undefined,
          yearTag: isJanFirst ? yearStr : undefined,
          isYearStart: isJanFirst && i > 0,
          startIso: d,
          endIso: d,
          isCurrent: d === todayIso,
          isWeekend: isWeekendIso(d),
        };
      });
    }

    if (zoomScale === 'month') {
      // Luni-pe-săptămâni continuu
      const startAnchor = addDays(todayIso, -timelineRange.past * 7);
      return Array.from({ length: total }, (_, i) => {
        const wStart = addDays(startAnchor, i * 7);
        const wEnd = addDays(wStart, 6);
        const prevStart = i > 0 ? addDays(startAnchor, (i - 1) * 7) : wStart;
        const isNewYear = i > 0 && wStart.slice(0, 4) !== prevStart.slice(0, 4);
        const monthIdx = Number(wStart.slice(5, 7)) - 1;
        return {
          key: `w-${wStart}`,
          label: `${wStart.slice(8, 10)} ${MONTHS_SHORT[monthIdx]}`,
          subLabel: wStart.slice(0, 4),
          yearTag: isNewYear ? wStart.slice(0, 4) : undefined,
          isYearStart: isNewYear,
          startIso: wStart,
          endIso: wEnd,
          isCurrent: todayIso >= wStart && todayIso <= wEnd,
          isWeekend: false,
        };
      });
    }

    // zoomScale === 'year' -> Luni continue peste ani (ex: Aug 2026 -> Dec 2028 -> ...)
    const [baseY, baseM] = todayIso.split('-').map(Number);
    return Array.from({ length: total }, (_, i) => {
      const offsetMonths = i - timelineRange.past;
      const dt = new Date(Date.UTC(baseY, baseM - 1 + offsetMonths, 1));
      const y = dt.getUTCFullYear();
      const mIdx = dt.getUTCMonth();
      const mStart = dt.toISOString().slice(0, 10);
      const mEnd = new Date(Date.UTC(y, mIdx + 1, 0)).toISOString().slice(0, 10);
      const isJan = mIdx === 0;

      return {
        key: `m-${y}-${mIdx}`,
        label: MONTHS_SHORT[mIdx],
        subLabel: String(y),
        yearTag: isJan ? String(y) : undefined,
        isYearStart: isJan && i > 0,
        startIso: mStart,
        endIso: mEnd,
        isCurrent: todayIso >= mStart && todayIso <= mEnd,
        isWeekend: false,
      };
    });
  }, [todayIso, zoomScale, timelineRange]);

  const trackWidthPx = timelineCols.length * colWidth;

  // Convertor exact Dată -> Pixeli pe track (aliniat la zi, săptămână și lună reală)
  function dateToPx(isoDate: string, edge: 'start' | 'end' = 'start'): number {
    if (timelineCols.length === 0) return 0;
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;
    if (isoDate < winStart) return 0;
    if (isoDate > winEnd) return trackWidthPx;

    for (let i = 0; i < timelineCols.length; i++) {
      const col = timelineCols[i];
      if (isoDate >= col.startIso && isoDate <= col.endIso) {
        const colDays = Math.max(1, diffDays(col.startIso, col.endIso) + 1);
        const dayOffset = diffDays(col.startIso, isoDate) + (edge === 'end' ? 1 : 0);
        return i * colWidth + (dayOffset / colDays) * colWidth;
      }
    }
    return 0;
  }

  function computeSpanPx(startIso: string | null, endIso: string | null) {
    if (timelineCols.length === 0 || !todayIso) return null;
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;

    const effStart = startIso || endIso || todayIso;
    const effEnd = endIso || effStart;
    if (effEnd < winStart || effStart > winEnd) return null;

    const leftPx = dateToPx(effStart, 'start');
    const rightPx = dateToPx(effEnd, 'end');
    const widthPx = Math.max(18, rightPx - leftPx);

    return { leftPx, widthPx, rightPx: leftPx + widthPx };
  }

  const todayLinePx = useMemo(() => {
    if (!todayIso || timelineCols.length === 0) return null;
    const winStart = timelineCols[0].startIso;
    const winEnd = timelineCols[timelineCols.length - 1].endIso;
    if (todayIso < winStart || todayIso > winEnd) return null;
    return (dateToPx(todayIso, 'start') + dateToPx(todayIso, 'end')) / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayIso, timelineCols, colWidth]);

  // Păstrează poziția scroll-ului stabilă când se adaugă coloane noi în stânga
  useLayoutEffect(() => {
    if (pendingTimelineScrollDeltaRef.current !== 0 && timelineScrollRef.current) {
      timelineScrollRef.current.scrollLeft += pendingTimelineScrollDeltaRef.current;
      pendingTimelineScrollDeltaRef.current = 0;
    }
  }, [timelineCols.length]);

  // Poziționează linia „Azi” în prima treime stângă la încărcare sau la schimbare de Zoom
  useEffect(() => {
    if (
      viewMode === 'gantt' &&
      shouldScrollToTodayRef.current &&
      todayLinePx !== null &&
      timelineScrollRef.current
    ) {
      timelineScrollRef.current.scrollLeft = Math.max(0, todayLinePx - 140);
      shouldScrollToTodayRef.current = false;
    }
  }, [viewMode, todayLinePx, zoomScale]);

  function handleTimelineScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const now = Date.now();
    if (now - timelineExtendLockRef.current < 160) return;

    const step = ZOOM_CONFIG[zoomScale].stepUnits;

    // Aproape de marginea dreaptă -> extindem viitorul (2027, 2028, 2029...)
    if (el.scrollWidth - (el.scrollLeft + el.clientWidth) < 320) {
      timelineExtendLockRef.current = now;
      setTimelineRange((prev) => ({ ...prev, future: prev.future + step }));
      return;
    }

    // Aproape de marginea stângă -> extindem trecutul fără să sară ecranul
    if (el.scrollLeft < 240) {
      timelineExtendLockRef.current = now;
      pendingTimelineScrollDeltaRef.current += step * colWidth;
      setTimelineRange((prev) => ({ ...prev, past: prev.past + step }));
    }
  }

  function handleZoomChange(nextZoom: ZoomScale) {
    setZoomScale(nextZoom);
    setTimelineRange({
      past: ZOOM_CONFIG[nextZoom].initPast,
      future: ZOOM_CONFIG[nextZoom].initFuture,
    });
    shouldScrollToTodayRef.current = true;
  }

  function scrollTimelineToToday() {
    if (todayLinePx === null || !timelineScrollRef.current) return;
    timelineScrollRef.current.scrollTo({
      left: Math.max(0, todayLinePx - 140),
      behavior: 'smooth',
    });
  }

  function scrollTimelineBy(deltaPx: number) {
    if (!timelineScrollRef.current) return;
    timelineScrollRef.current.scrollBy({ left: deltaPx, behavior: 'smooth' });
  }

  // =========================================================================
  // INFINITE VERTICAL SCROLL CALENDAR (FĂRĂ LIMITĂ PE O SINGURĂ LUNĂ)
  // =========================================================================
  const infiniteCalendarMonths = useMemo(() => {
    if (!todayIso) return [];
    const [baseY, baseM] = todayIso.split('-').map(Number);
    const list: {
      offset: number;
      key: string;
      year: number;
      month: number;
      cells: (string | null)[];
    }[] = [];

    for (let off = calRange.startOffset; off <= calRange.endOffset; off++) {
      const dt = new Date(Date.UTC(baseY, baseM - 1 + off, 1));
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth();
      const startWeekday = (dt.getUTCDay() + 6) % 7;
      const daysCount = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const cells: (string | null)[] = [];
      for (let i = 0; i < startWeekday; i++) cells.push(null);
      for (let d = 1; d <= daysCount; d++) {
        cells.push(new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10));
      }
      list.push({ offset: off, key: `${y}-${m}`, year: y, month: m, cells });
    }
    return list;
  }, [todayIso, calRange]);

  useLayoutEffect(() => {
    if (pendingCalPrependHeightRef.current !== null && calendarScrollRef.current) {
      const addedHeight =
        calendarScrollRef.current.scrollHeight - pendingCalPrependHeightRef.current;
      calendarScrollRef.current.scrollTop += addedHeight;
      pendingCalPrependHeightRef.current = null;
    }
  }, [calRange.startOffset]);

  useEffect(() => {
    if (viewMode === 'calendar' && !calInitialScrollDoneRef.current && calendarScrollRef.current) {
      const curEl = calendarScrollRef.current.querySelector('[data-month-offset="0"]');
      if (curEl) {
        curEl.scrollIntoView({ block: 'start' });
        calInitialScrollDoneRef.current = true;
      }
    }
    if (viewMode !== 'calendar') {
      calInitialScrollDoneRef.current = false;
    }
  }, [viewMode, infiniteCalendarMonths.length]);

  function handleCalendarScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const now = Date.now();
    if (now - calExtendLockRef.current < 180) return;

    if (el.scrollHeight - (el.scrollTop + el.clientHeight) < 420) {
      calExtendLockRef.current = now;
      setCalRange((prev) => ({ ...prev, endOffset: prev.endOffset + 6 }));
      return;
    }

    if (el.scrollTop < 180) {
      calExtendLockRef.current = now;
      pendingCalPrependHeightRef.current = el.scrollHeight;
      setCalRange((prev) => ({ ...prev, startOffset: prev.startOffset - 4 }));
    }
  }

  function scrollCalendarToToday() {
    const el = calendarScrollRef.current?.querySelector('[data-month-offset="0"]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // =========================================================================
  // FILTRARE PROIECTE & TASK-URI
  // =========================================================================
  const visibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (scopeFilter === 'core_team' && !p.is_core_team) return false;
      if (scopeFilter === 'alumni' && p.is_core_team) return false;
      if (effectiveDept && p.department !== effectiveDept) return false;
      if (effectiveProject && p.id !== effectiveProject) return false;
      if (filterAssignee && p.owner_id !== filterAssignee) return false;
      return true;
    });
  }, [projects, scopeFilter, effectiveDept, effectiveProject, filterAssignee]);

  const coreTeamProjects = useMemo(
    () => visibleProjects.filter((p) => p.is_core_team),
    [visibleProjects]
  );
  const alumniProjects = useMemo(
    () => visibleProjects.filter((p) => !p.is_core_team),
    [visibleProjects]
  );

  const visibleProjectIdSet = useMemo(
    () => new Set(visibleProjects.map((p) => p.id)),
    [visibleProjects]
  );

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (effectiveDept && t.department !== effectiveDept) return false;
      if (effectiveProject && t.project_id !== effectiveProject) return false;
      if (filterAssignee && t.assignee_id !== filterAssignee) return false;
      if (onlyMine && !t.is_my_task) return false;

      if (scopeFilter !== 'all') {
        if (t.project_id) {
          if (!visibleProjectIdSet.has(t.project_id)) return false;
        } else {
          if (scopeFilter === 'core_team' && !t.is_my_task) return false;
          if (scopeFilter === 'alumni' && t.is_my_task) return false;
        }
      }
      return true;
    });
  }, [
    tasks,
    scopeFilter,
    visibleProjectIdSet,
    effectiveDept,
    effectiveProject,
    filterAssignee,
    onlyMine,
  ]);

  const standaloneTasks = useMemo(
    () => visibleTasks.filter((t) => !t.project_id && !t.parent_task_id),
    [visibleTasks]
  );

  const columnLoads = useMemo(() => {
    return timelineCols.map((col) => {
      const overlapping = visibleTasks.filter((t) => {
        if (t.status === 'done') return false;
        const s = t.start_date || t.deadline;
        const e = t.deadline || s;
        if (!s || !e) return false;
        return s <= col.endIso && e >= col.startIso;
      });
      const totalHours = overlapping.reduce(
        (acc, t) => acc + Number(t.estimated_hours || 2),
        0
      );
      return {
        col,
        tasks: overlapping,
        count: overlapping.length,
        hours: totalHours,
      };
    });
  }, [timelineCols, visibleTasks]);

  const inspectedLoad = inspectedColKey
    ? columnLoads.find((c) => c.col.key === inspectedColKey) || null
    : null;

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

  function handleExportGantt(format: 'pdf' | 'svg') {
    if (!todayIso) return;
    const titlePrefix = selectedDepartment
      ? `Timeline ${DEPARTMENTS[selectedDepartment].label}`
      : onlyCoreTeamFromNav
        ? 'Timeline Core Team'
        : 'Master Timeline · Proiecte CODE Kids Alumni';

    exportGanttDocument({
      title: titlePrefix,
      projects: visibleProjects,
      tasks: visibleTasks,
      standaloneTasks,
      personMap,
      todayIso,
      theme: exportTheme,
      range: exportRange,
      includeTasks: exportIncludeTasks,
      format,
    });
    setExportOpen(false);
  }

  function copyDepartmentSummary(deptKey: DepartmentKey) {
    const meta = DEPARTMENTS[deptKey];
    const coord = people.find(
      (p) =>
        p.department === deptKey &&
        (p.role === 'Coordonator' || (deptKey === 'Board' && p.role === 'Lider'))
    );
    const deptProjects = projects.filter(
      (p) => p.department === deptKey && p.status === 'active'
    );
    const deptTasks = tasks.filter(
      (t) => t.department === deptKey && t.status !== 'done'
    );
    const avgProgress = deptProjects.length
      ? Math.round(
          deptProjects.reduce((acc, p) => acc + p.progress, 0) / deptProjects.length
        )
      : 0;

    const lines = [
      `📌 *Weekly Summary — ${meta.label}* (${new Date().toLocaleDateString('ro-RO')})`,
      coord ? `👤 Coordonator: ${coord.full_name}` : null,
      `📊 Progres mediu proiecte active: *${avgProgress}%*`,
      '',
      '*Proiecte:*',
      ...(deptProjects.length
        ? deptProjects.map((p) => `• ${p.title} — ${p.progress}%`)
        : ['• Niciun proiect activ']),
      '',
      '*Task-uri deschise:*',
      ...(deptTasks.length
        ? deptTasks.map((t) => {
            const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
            return `• ${t.title}${assignee ? ` (@${assignee})` : ''}${t.deadline ? ` — ${t.deadline}` : ''}`;
          })
        : ['• Totul finalizat!']),
    ].filter((l) => l !== null);

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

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

  async function toggleTaskDoneQuick(task: TaskItem) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_task_done',
        id: task.id,
        done: task.status !== 'done',
      }),
    });
    await onRefresh();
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

  async function updateTaskField(taskId: string, fields: Record<string, unknown>) {
    await fetch('/api/pmp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_task',
        id: taskId,
        ...fields,
      }),
    });
    await onRefresh();
  }

  const activeDeptMeta = selectedDepartment ? DEPARTMENTS[selectedDepartment] : null;
  const activeDeptCoord = selectedDepartment
    ? people.find(
        (p) =>
          p.department === selectedDepartment &&
          (p.role === 'Coordonator' ||
            (selectedDepartment === 'Board' && p.role === 'Lider'))
      )
    : null;
  const activeNavProject = selectedProjectFromNav
    ? projectMap.get(selectedProjectFromNav) || null
    : null;

  /* =========================================================================
     HELPER: GRID VERTICAL + LINIE AZI + SEPARATOR AN
     ========================================================================= */
  function renderTrackGrid(rowKey: string) {
    return (
      <>
        <div
          className="pointer-events-none absolute inset-0 flex"
          style={{ width: `${trackWidthPx}px` }}
        >
          {timelineCols.map((col) => (
            <div
              key={`bg-${rowKey}-${col.key}`}
              style={{ width: `${colWidth}px` }}
              className={`shrink-0 border-r ${
                col.isYearStart
                  ? 'border-l-2 border-l-indigo-400/40 border-r-white/[0.025]'
                  : 'border-r-white/[0.025]'
              } ${col.isWeekend ? 'bg-white/[0.015]' : ''}`}
            />
          ))}
        </div>

        {todayLinePx !== null && (
          <div
            style={{ left: `${todayLinePx}px` }}
            className="pointer-events-none absolute inset-y-0 z-10 w-px bg-emerald-400/60"
          />
        )}
      </>
    );
  }

  /* =========================================================================
     HELPER RANDARE TASK + SUBTASK-URI PE TIMELINE (STICKY LEFT + PX TRACK)
     ========================================================================= */
  function renderTaskAndSubtasksRows(
    t: TaskItem,
    showDeptDot = false,
    projectStartIso?: string | null
  ) {
    const subtasks = tasks.filter((st) => st.parent_task_id === t.id);
    const isTaskExpanded = Boolean(expandedTaskIds[t.id]);
    const tSpan = computeSpanPx(t.start_date, t.deadline);
    const assignee = t.assignee_id ? personMap.get(t.assignee_id)?.full_name : null;
    const prio = PRIORITY_META[t.priority || 'medium'];
    const deptMeta = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
    const isBlocked = Boolean(
      t.blocked_by_id && taskMap.get(t.blocked_by_id)?.status !== 'done'
    );
    const isPrepTask = Boolean(
      projectStartIso && (t.start_date || t.deadline) && (t.start_date || t.deadline)! < projectStartIso
    );

    return (
      <div key={t.id}>
        <div className="group flex items-center border-t border-white/[0.03] text-xs transition hover:bg-white/[0.02]">
          <div
            style={{ width: `${LEFT_COL_WIDTH}px` }}
            className="sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-white/[0.06] bg-[#101115] py-2 pl-8 pr-4 group-hover:bg-[#14161c]"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {subtasks.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTaskIds((prev) => ({
                      ...prev,
                      [t.id]: !prev[t.id],
                    }))
                  }
                  className="text-[10px] text-zinc-500 hover:text-zinc-200"
                >
                  {isTaskExpanded ? '▾' : '▸'}
                </button>
              ) : (
                <span className="text-[10px] text-zinc-700">└</span>
              )}

              <button
                type="button"
                onClick={() => onOpenTaskModal(t)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    t.type === 'milestone'
                      ? t.is_milestone_approved
                        ? 'bg-emerald-400'
                        : 'bg-amber-400'
                      : t.status === 'done'
                        ? 'bg-emerald-500/60'
                        : prio.dot
                  }`}
                />
                <span
                  className={`truncate ${
                    t.status === 'done'
                      ? 'text-zinc-500 line-through'
                      : 'text-zinc-300 group-hover:text-white'
                  }`}
                >
                  {isBlocked ? '🔒 ' : ''}
                  {t.title}
                </span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 text-[10px] text-zinc-500">
              {isPrepTask && (
                <span
                  title="Prep task — programat înainte de startul oficial al proiectului"
                  className="rounded border border-sky-400/25 bg-sky-500/10 px-1 py-0.2 text-[9px] text-sky-300"
                >
                  Prep
                </span>
              )}
              {t.needs_pm_sync && (
                <span
                  title="De discutat cu Vlad (PM)"
                  className="rounded bg-violet-500/20 px-1 py-0.2 text-[9px] text-violet-300"
                >
                  💬 PM
                </span>
              )}
              {showDeptDot && (
                <span
                  title={deptMeta.label}
                  className={`h-1.5 w-1.5 rounded-full ${deptMeta.dotBg}`}
                />
              )}
              {subtasks.length > 0 && (
                <span className="font-mono">
                  {subtasks.filter((s) => s.status === 'done').length}/{subtasks.length}
                </span>
              )}
              {assignee && <span>{assignee.split(' ')[0]}</span>}
            </div>
          </div>

          <div
            onClick={() => onOpenTaskModal(t)}
            style={{ width: `${trackWidthPx}px` }}
            className="relative h-8 shrink-0 cursor-pointer"
          >
            {renderTrackGrid(`t-${t.id}`)}

            {tSpan && (
              <>
                <div
                  style={{
                    left: `${tSpan.leftPx}px`,
                    width: `${tSpan.widthPx}px`,
                  }}
                  className={`absolute top-2 h-4 rounded-md px-2 text-[10px] leading-4 transition ${
                    t.type === 'milestone'
                      ? t.is_milestone_approved
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-amber-500/25 text-amber-200'
                      : t.status === 'done'
                        ? 'bg-white/[0.04] text-zinc-500'
                        : isPrepTask
                          ? 'border border-dashed border-sky-400/50 bg-sky-500/15 text-sky-200 group-hover:bg-sky-500/25'
                          : 'bg-white/[0.1] text-zinc-200 group-hover:bg-white/[0.16]'
                  }`}
                >
                  {tSpan.widthPx >= 110 && (
                    <span className="block truncate">{t.title}</span>
                  )}
                </div>

                {tSpan.widthPx < 110 && (
                  <span
                    style={{
                      left: `${tSpan.rightPx + 8}px`,
                    }}
                    className="pointer-events-none absolute top-2 whitespace-nowrap text-[11px] text-zinc-400"
                  >
                    {t.title}
                    {assignee ? ` · ${assignee.split(' ')[0]}` : ''}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* SUBTASK-URI */}
        {isTaskExpanded &&
          subtasks.map((sub) => {
            const subSpan = computeSpanPx(sub.start_date, sub.deadline);
            return (
              <div
                key={sub.id}
                onClick={() => onOpenTaskModal(sub)}
                className="flex cursor-pointer items-center border-t border-white/[0.02] text-[11px] hover:bg-white/[0.02]"
              >
                <div
                  style={{ width: `${LEFT_COL_WIDTH}px` }}
                  className="sticky left-0 z-20 shrink-0 truncate border-r border-white/[0.06] bg-[#101115] py-1.5 pl-14 pr-4 text-zinc-500"
                >
                  ↳ {sub.title}
                </div>
                <div
                  style={{ width: `${trackWidthPx}px` }}
                  className="relative h-7 shrink-0"
                >
                  {renderTrackGrid(`sub-${sub.id}`)}
                  {subSpan && (
                    <>
                      <div
                        style={{
                          left: `${subSpan.leftPx}px`,
                          width: `${subSpan.widthPx}px`,
                        }}
                        className="absolute top-2 h-3 rounded bg-white/[0.06]"
                      />
                      <span
                        style={{ left: `${subSpan.rightPx + 8}px` }}
                        className="pointer-events-none absolute top-1.5 whitespace-nowrap text-[10px] text-zinc-500"
                      >
                        {sub.title}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
      </div>
    );
  }

  /* =========================================================================
     HELPER RANDARE RÂND PROIECT + PREP SHADOW + OVERRUN SHADOW + TASK-URI
     ========================================================================= */
  function renderProjectTimelineRows(proj: Project) {
    const meta = DEPARTMENTS[proj.department] || DEPARTMENTS.Board;
    const isExpanded = Boolean(expandedProjectIds[proj.id]);
    const rootTasks = visibleTasks.filter(
      (t) => t.project_id === proj.id && !t.parent_task_id
    );
    const allProjTasks = tasks.filter((t) => t.project_id === proj.id);
    const milestones = rootTasks.filter((t) => t.type === 'milestone');

    // Calculăm Prep Runway (cel mai devreme task înainte de start_date) & Overrun (task după deadline)
    let earliestTaskStart: string | null = null;
    let latestTaskEnd: string | null = null;
    let prepTaskCount = 0;

    for (const t of allProjTasks) {
      const ts = t.start_date || t.deadline;
      const te = t.deadline || ts;
      if (ts && (!earliestTaskStart || ts < earliestTaskStart)) earliestTaskStart = ts;
      if (te && (!latestTaskEnd || te > latestTaskEnd)) latestTaskEnd = te;
      if (proj.start_date && ts && ts < proj.start_date) prepTaskCount++;
    }

    const effProjStart = proj.start_date || proj.deadline || earliestTaskStart;
    const effProjEnd = proj.deadline || proj.start_date || latestTaskEnd;

    const projSpan = computeSpanPx(effProjStart, effProjEnd);

    // Shadow bar de pregătire (de la cel mai devreme prep task până la startul oficial al proiectului)
    let prepShadow: { leftPx: number; widthPx: number } | null = null;
    if (
      timelineCols.length > 0 &&
      proj.start_date &&
      earliestTaskStart &&
      earliestTaskStart < proj.start_date
    ) {
      const winStart = timelineCols[0].startIso;
      const winEnd = timelineCols[timelineCols.length - 1].endIso;
      if (proj.start_date >= winStart && earliestTaskStart <= winEnd) {
        const pLeft = dateToPx(earliestTaskStart, 'start');
        const pRight = dateToPx(proj.start_date, 'start');
        if (pRight > pLeft) {
          prepShadow = { leftPx: pLeft, widthPx: Math.max(10, pRight - pLeft) };
        }
      }
    }

    // Shadow bar de depășire (dacă vreun task trece de deadline-ul proiectului)
    let overrunShadow: { leftPx: number; widthPx: number } | null = null;
    if (
      timelineCols.length > 0 &&
      proj.deadline &&
      latestTaskEnd &&
      latestTaskEnd > proj.deadline
    ) {
      const winStart = timelineCols[0].startIso;
      const winEnd = timelineCols[timelineCols.length - 1].endIso;
      if (latestTaskEnd >= winStart && proj.deadline <= winEnd) {
        const oLeft = dateToPx(proj.deadline, 'end');
        const oRight = dateToPx(latestTaskEnd, 'end');
        if (oRight > oLeft) {
          overrunShadow = { leftPx: oLeft, widthPx: Math.max(8, oRight - oLeft) };
        }
      }
    }

    const owner = proj.owner_id ? personMap.get(proj.owner_id) : null;
    const isProjectBlocked = Boolean(
      proj.blocked_by_project_id &&
        projectMap.get(proj.blocked_by_project_id)?.status !== 'completed'
    );

    return (
      <div
        key={proj.id}
        className={`border-b border-white/[0.05] last:border-b-0 ${
          proj.is_core_team ? 'bg-amber-500/[0.015]' : ''
        }`}
      >
        <div className="group flex items-center transition hover:bg-white/[0.025]">
          <div
            style={{ width: `${LEFT_COL_WIDTH}px` }}
            className={`sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-white/[0.06] px-4 py-3 text-xs ${
              proj.is_core_team
                ? 'bg-[#141312] group-hover:bg-[#191714]'
                : 'bg-[#101115] group-hover:bg-[#15171d]'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setExpandedProjectIds((prev) => ({
                    ...prev,
                    [proj.id]: !prev[proj.id],
                  }))
                }
                className="text-zinc-500 hover:text-zinc-200"
              >
                {isExpanded ? '▾' : '▸'}
              </button>

              {proj.is_core_team ? (
                <span title="Core Team Project" className="shrink-0 text-[11px] text-amber-400">
                  ✦
                </span>
              ) : (
                <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotBg}`} />
              )}

              <button
                type="button"
                onClick={() => openProjectDrawer(proj)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-medium text-zinc-100 group-hover:text-white">
                    {proj.title}
                  </span>
                  {prepShadow && (
                    <span
                      title={`Include ${prepTaskCount} prep task-uri din ${earliestTaskStart} până la startul ${proj.start_date}`}
                      className="shrink-0 rounded border border-sky-400/30 bg-sky-500/10 px-1 py-0.2 text-[9px] text-sky-300"
                    >
                      Prep
                    </span>
                  )}
                  {proj.needs_pm_sync && (
                    <span
                      title="De discutat cu Vlad (PM)"
                      className="shrink-0 rounded bg-violet-500/20 px-1 py-0.2 text-[9px] text-violet-300"
                    >
                      💬 PM
                    </span>
                  )}
                  {isProjectBlocked && (
                    <span title="Proiect blocat de alt proiect" className="text-[10px]">
                      🔒
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                  <span>{meta.label}</span>
                  {owner && <span>· {owner.full_name.split(' ')[0]}</span>}
                </div>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-[11px] text-zinc-400">{proj.progress}%</span>
              <button
                type="button"
                onClick={() => {
                  setInlineProjectId(inlineProjectId === proj.id ? null : proj.id);
                  setExpandedProjectIds((prev) => ({ ...prev, [proj.id]: true }));
                }}
                className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] text-zinc-200 opacity-0 transition hover:bg-white/[0.15] group-hover:opacity-100"
              >
                + Task
              </button>
            </div>
          </div>

          <div
            onClick={() => openProjectDrawer(proj)}
            style={{ width: `${trackWidthPx}px` }}
            className="relative h-12 shrink-0 cursor-pointer"
          >
            {renderTrackGrid(`proj-${proj.id}`)}

            {/* PREP RUNWAY SHADOW BAR (Pregătiri înainte de startul oficial) */}
            {prepShadow && (
              <div
                style={{
                  left: `${prepShadow.leftPx}px`,
                  width: `${prepShadow.widthPx}px`,
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, rgba(148,163,184,0.12) 0px, rgba(148,163,184,0.12) 4px, transparent 4px, transparent 8px)',
                }}
                title={`Prep Runway (${prepTaskCount} task-uri): ${earliestTaskStart} → ${proj.start_date}`}
                className="absolute top-3 flex h-6 items-center overflow-hidden rounded-l-lg border border-r-0 border-dashed border-sky-400/45 px-2"
              >
                {prepShadow.widthPx >= 48 && (
                  <span className="truncate font-mono text-[9px] font-semibold uppercase tracking-wider text-sky-300/80">
                    Prep
                  </span>
                )}
              </div>
            )}

            {/* BARA PRINCIPALĂ SOLIDĂ A PROIECTULUI */}
            {projSpan && (
              <>
                <div
                  style={{
                    left: `${projSpan.leftPx}px`,
                    width: `${projSpan.widthPx}px`,
                  }}
                  title={`${proj.title} (${effProjStart || '?'} → ${effProjEnd || '?'}) · ${proj.progress}%`}
                  className={`absolute top-2.5 h-7 overflow-hidden border backdrop-blur-sm transition-all group-hover:brightness-110 ${
                    prepShadow ? 'rounded-r-lg' : 'rounded-lg'
                  } ${
                    proj.is_core_team
                      ? 'border-amber-400/45 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.08)]'
                      : 'border-white/[0.14] bg-white/[0.07]'
                  }`}
                >
                  <div
                    className={`h-full transition-all ${
                      proj.is_core_team ? 'bg-amber-400/35' : `${meta.barBg} opacity-45`
                    }`}
                    style={{ width: `${proj.progress}%` }}
                  />
                  {projSpan.widthPx >= 130 && (
                    <div className="absolute inset-0 flex items-center justify-between gap-2 px-2.5 text-[11px]">
                      <span className="truncate font-medium text-white">
                        {proj.is_core_team ? '✦ ' : ''}
                        {proj.title}
                      </span>
                      {owner && (
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-black/40 font-mono text-[9px] font-bold text-zinc-200">
                          {getInitials(owner.full_name)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {projSpan.widthPx < 130 && (
                  <span
                    style={{
                      left: `${
                        (overrunShadow
                          ? overrunShadow.leftPx + overrunShadow.widthPx
                          : projSpan.rightPx) + 8
                      }px`,
                    }}
                    className="pointer-events-none absolute top-3.5 whitespace-nowrap text-[11px] font-medium text-zinc-200"
                  >
                    {proj.is_core_team ? '✦ ' : ''}
                    {proj.title}
                  </span>
                )}
              </>
            )}

            {/* OVERRUN SHADOW (Task-uri care trec peste deadline-ul proiectului) */}
            {overrunShadow && (
              <div
                style={{
                  left: `${overrunShadow.leftPx}px`,
                  width: `${overrunShadow.widthPx}px`,
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(244,63,94,0.2) 0px, rgba(244,63,94,0.2) 4px, transparent 4px, transparent 8px)',
                }}
                title={`Depășire deadline proiect: task-uri până pe ${latestTaskEnd}`}
                className="absolute top-3 h-6 rounded-r-lg border border-l-0 border-dashed border-rose-400/55"
              />
            )}

            {/* MILESTONES */}
            {milestones.map((ms) => {
              if (!ms.deadline) return null;
              const mx = dateToPx(ms.deadline, 'start');
              return (
                <div
                  key={ms.id}
                  style={{ left: `${mx}px` }}
                  title={`Milestone: ${ms.title} (${ms.deadline})`}
                  className={`absolute top-1.5 z-20 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border border-[#101115] shadow ${
                    ms.is_milestone_approved ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* FORMULAR INLINE + TASK (sticky pe lățimea viewport-ului) */}
        {inlineProjectId === proj.id && (
          <form
            onSubmit={(e) => handleCreateInlineTask(e, proj)}
            className="sticky left-0 z-20 grid max-w-5xl gap-2 border-t border-white/[0.06] bg-[#14161C] px-8 py-2.5 text-xs sm:grid-cols-[105px_1fr_185px_185px_auto]"
          >
            <select
              value={inlineTaskType}
              onChange={(e) =>
                setInlineTaskType(e.target.value as 'task' | 'milestone')
              }
              className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2 py-1 text-zinc-200"
            >
              <option value="task">Task</option>
              <option value="milestone">Milestone</option>
            </select>
            <input
              type="text"
              autoFocus
              required
              value={inlineTaskTitle}
              onChange={(e) => setInlineTaskTitle(e.target.value)}
              placeholder={`Task sau Prep Task în ${proj.title}...`}
              className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1 text-zinc-100 focus:outline-none"
            />
            <AlumniSearchPicker
              people={people}
              tasks={tasks}
              value={inlineAssigneeId}
              onChange={setInlineAssigneeId}
              onPersonCreated={onRefresh}
              placeholder="Responsabil..."
            />
            <CalendarRangePicker
              startDate={inlineStart}
              endDate={inlineEnd}
              onChange={(s, e) => {
                setInlineStart(s);
                setInlineEnd(e);
              }}
              alignRight
            />
            <div className="flex gap-1">
              <button
                type="submit"
                className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white"
              >
                Adaugă
              </button>
              <button
                type="button"
                onClick={() => setInlineProjectId(null)}
                className="rounded-lg px-2 py-1 text-zinc-500 hover:text-zinc-200"
              >
                ✕
              </button>
            </div>
          </form>
        )}

        {/* TASK-URI & SUBTASK-URI */}
        {isExpanded &&
          rootTasks.map((t) => renderTaskAndSubtasksRows(t, false, proj.start_date))}
      </div>
    );
  }

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-40 flex flex-col bg-[#101115] text-zinc-100'
          : 'flex h-full flex-col bg-[#101115]'
      }
    >
      {/* SINGLE UNIFIED ASANA-STYLE WORKSPACE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {onlyCoreTeamFromNav && !activeDeptMeta ? (
              <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                <span>✦</span>
                <span>Core Team Projects</span>
              </span>
            ) : activeDeptMeta ? (
              <>
                <span className={`h-2.5 w-2.5 rounded-full ${activeDeptMeta.dotBg}`} />
                <span className="text-sm font-semibold text-zinc-100">
                  {activeDeptMeta.label}
                </span>
                {activeNavProject && (
                  <>
                    <span className="text-zinc-600">/</span>
                    <span className="text-sm font-medium text-zinc-300">
                      {activeNavProject.title}
                    </span>
                  </>
                )}
                {activeDeptCoord && !activeNavProject && (
                  <span className="hidden rounded-full bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-zinc-400 md:inline">
                    Coord: {activeDeptCoord.full_name}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => copyDepartmentSummary(selectedDepartment!)}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-400 hover:text-zinc-200"
                >
                  {copiedSummary ? '✓ Copiat' : '📋 Summary'}
                </button>
                {onClearNavSelection && (
                  <button
                    type="button"
                    onClick={onClearNavSelection}
                    className="rounded px-1.5 py-0.5 text-xs text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-300"
                  >
                    ✕
                  </button>
                )}
              </>
            ) : (
              <span className="text-sm font-semibold text-zinc-100">Proiecte</span>
            )}
          </div>

          <div className="h-4 w-px bg-white/[0.08]" />

          <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.03] p-0.5 text-xs">
            {[
              { id: 'gantt', label: 'Timeline' },
              { id: 'kanban', label: 'Board' },
              { id: 'calendar', label: 'Calendar' },
              { id: 'database', label: 'Listă' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as WorkspaceMode)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === tab.id
                    ? 'bg-white/[0.1] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!onlyCoreTeamFromNav && !selectedProjectFromNav && (
            <div className="hidden items-center gap-0.5 rounded-xl bg-white/[0.03] p-0.5 text-[11px] lg:flex">
              {[
                { id: 'all', label: 'Toate' },
                { id: 'core_team', label: '✦ Core Team' },
                { id: 'alumni', label: '◎ Alumni' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScopeFilter(s.id as ScopeFilter)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    scopeFilter === s.id
                      ? s.id === 'core_team'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-white/[0.1] text-white'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Zoom, Navigation, Export PDF, Popover Filters & Actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {viewMode === 'gantt' && (
            <>
              <select
                value={zoomScale}
                onChange={(e) => handleZoomChange(e.target.value as ZoomScale)}
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-zinc-200 focus:outline-none"
              >
                <option value="day">Zi pe zi</option>
                <option value="week">Săptămâni</option>
                <option value="month">Luni (săpt.)</option>
                <option value="year">Ani continuu</option>
              </select>

              <div className="flex items-center rounded-lg border border-white/[0.07] bg-white/[0.03]">
                <button
                  type="button"
                  onClick={() => scrollTimelineBy(-480)}
                  className="px-2 py-1.5 text-zinc-400 hover:text-white"
                  title="Derulează spre trecut"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={scrollTimelineToToday}
                  className="border-x border-white/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-300 hover:text-white"
                >
                  Azi
                </button>
                <button
                  type="button"
                  onClick={() => scrollTimelineBy(480)}
                  className="px-2 py-1.5 text-zinc-400 hover:text-white"
                  title="Derulează spre viitor"
                >
                  ›
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowLoadHeatmap((l) => !l)}
                className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                  showLoadHeatmap
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-300'
                    : 'border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                ⚡ Load
              </button>

              {/* EXPORT GANTT PDF / SVG POPOVER */}
              <div ref={exportPopoverRef} className="relative">
                <button
                  type="button"
                  onClick={() => setExportOpen((o) => !o)}
                  className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 font-medium text-zinc-300 transition hover:border-emerald-400/40 hover:text-emerald-300"
                >
                  📄 Export PDF
                </button>

                {exportOpen && (
                  <div className="absolute right-0 z-50 mt-2 w-72 space-y-3 rounded-2xl border border-white/[0.1] bg-[#171920] p-4 shadow-2xl">
                    <div className="font-semibold text-zinc-100">Export Gantt Roadmap</div>

                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">
                        Interval exportat
                      </label>
                      <select
                        value={exportRange}
                        onChange={(e) => setExportRange(e.target.value as GanttExportRange)}
                        className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                      >
                        <option value="auto">Auto (tot roadmap-ul + Prep)</option>
                        <option value="6m">Următoarele 6 luni</option>
                        <option value="12m">Următoarele 12 luni</option>
                        <option value="18m">Următoarele 18 luni</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-400">
                        Temă document
                      </label>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setExportTheme('light')}
                          className={`rounded py-1 font-medium ${
                            exportTheme === 'light'
                              ? 'bg-white text-zinc-900'
                              : 'text-zinc-400'
                          }`}
                        >
                          ☀️ Print Alb
                        </button>
                        <button
                          type="button"
                          onClick={() => setExportTheme('dark')}
                          className={`rounded py-1 font-medium ${
                            exportTheme === 'dark'
                              ? 'bg-white/[0.15] text-white'
                              : 'text-zinc-400'
                          }`}
                        >
                          🌙 Dark
                        </button>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                      <input
                        type="checkbox"
                        checked={exportIncludeTasks}
                        onChange={(e) => setExportIncludeTasks(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>Include și task-urile detaliate</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleExportGantt('pdf')}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-emerald-400"
                      >
                        🖨️ Export PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportGantt('svg')}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/[0.1]"
                      >
                        ⬇ Vector SVG
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Popover Filtre */}
          <div ref={filterPopoverRef} className="relative">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              className={`rounded-lg border px-2.5 py-1.5 font-medium transition ${
                activeFiltersCount > 0
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/[0.07] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06]'
              }`}
            >
              Filtre{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''} ▾
            </button>

            {filtersOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 space-y-3 rounded-2xl border border-white/[0.1] bg-[#171920] p-4 shadow-2xl">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Tip Proiect</label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0F1014] p-1 text-[11px]">
                    {[
                      { id: 'all', label: 'Toate' },
                      { id: 'core_team', label: '✦ Core' },
                      { id: 'alumni', label: 'Alumni' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setScopeFilter(s.id as ScopeFilter)}
                        className={`rounded py-1 font-medium ${
                          scopeFilter === s.id
                            ? 'bg-white/[0.12] text-white'
                            : 'text-zinc-500'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {!selectedDepartment && (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Departament
                    </label>
                    <select
                      value={filterDept}
                      onChange={(e) => setFilterDept(e.target.value)}
                      className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                    >
                      <option value="">Toate departamentele</option>
                      {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                        <option key={k} value={k}>
                          {DEPARTMENTS[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!selectedProjectFromNav && (
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">Proiect</label>
                    <select
                      value={filterProject}
                      onChange={(e) => setFilterProject(e.target.value)}
                      className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                    >
                      <option value="">Toate proiectele</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Responsabil</label>
                  <AlumniSearchPicker
                    people={people}
                    tasks={tasks}
                    value={filterAssignee || null}
                    onChange={(id) => setFilterAssignee(id || '')}
                    onPersonCreated={onRefresh}
                    placeholder="Caută responsabil..."
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={onlyMine}
                    onChange={(e) => setOnlyMine(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Doar task-urile mele</span>
                </label>

                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterDept('');
                      setFilterProject('');
                      setFilterAssignee('');
                      setOnlyMine(false);
                    }}
                    className="w-full rounded-lg border border-white/[0.07] py-1 text-[11px] text-zinc-400 hover:text-white"
                  >
                    Resetează filtrele
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowNewProject((p) => !p)}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 font-medium text-zinc-900 transition hover:bg-white"
          >
            + Proiect
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-zinc-400 hover:text-zinc-100"
            title={isFullscreen ? 'Ieși din Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? '✕' : '⛶'}
          </button>
        </div>
      </div>

      {/* FORMULAR PROIECT NOU */}
      {showNewProject && (
        <form
          onSubmit={handleCreateProject}
          className="grid gap-3 border-b border-white/[0.06] bg-[#15171D] px-5 py-3.5 text-xs sm:grid-cols-6"
        >
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] text-zinc-400">Nume Proiect</label>
            <input
              type="text"
              autoFocus
              required
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="ex: Tabăra Alumni Vară 2027"
              className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-3 py-1.5 text-zinc-100 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Departament</label>
            <select
              value={projDept}
              onChange={(e) => setProjDept(e.target.value as DepartmentKey)}
              className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
            >
              {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                <option key={k} value={k}>
                  {DEPARTMENTS[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Responsabil</label>
            <AlumniSearchPicker
              people={people}
              tasks={tasks}
              value={projOwnerId}
              onChange={setProjOwnerId}
              onPersonCreated={onRefresh}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Interval oficial</label>
            <CalendarRangePicker
              startDate={projStart}
              endDate={projDeadline}
              onChange={(s, e) => {
                setProjStart(s);
                setProjDeadline(e);
              }}
              alignRight
            />
          </div>
          <div className="flex items-end justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 pb-1.5 text-amber-300">
              <input
                type="checkbox"
                checked={projIsCoreTeam}
                onChange={(e) => setProjIsCoreTeam(e.target.checked)}
                className="accent-amber-500"
              />
              <span>✦ Core Team</span>
            </label>
            <button
              type="submit"
              className="rounded-lg bg-zinc-100 px-3.5 py-1.5 font-medium text-zinc-900 hover:bg-white"
            >
              Creează
            </button>
          </div>
        </form>
      )}

      {/* 1. MASTER TIMELINE INFINIT (SCROLL ORIZONTAL CONTINUU + PREP SHADOWS) */}
      {viewMode === 'gantt' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {inspectedLoad && showLoadHeatmap && (
            <div className="flex items-center justify-between border-b border-white/[0.06] bg-sky-500/10 px-5 py-2 text-xs">
              <span className="text-sky-200">
                Load {inspectedLoad.col.label}:{' '}
                <strong>{inspectedLoad.count} task-uri active</strong> ({inspectedLoad.hours}h
                estimate)
              </span>
              <button
                type="button"
                onClick={() => setInspectedColKey(null)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          <div
            ref={timelineScrollRef}
            onScroll={handleTimelineScroll}
            className="min-h-0 flex-1 overflow-auto"
          >
            <div style={{ width: `${LEFT_COL_WIDTH + trackWidthPx}px` }}>
              {/* Sticky Header Zile / Săptămâni / Luni Continue */}
              <div className="sticky top-0 z-30 flex border-b border-white/[0.06] bg-[#13151A] text-[11px] text-zinc-500">
                <div
                  style={{ width: `${LEFT_COL_WIDTH}px` }}
                  className="sticky left-0 z-40 flex shrink-0 items-center justify-between border-r border-white/[0.06] bg-[#13151A] px-5 py-2.5 font-medium"
                >
                  <span>Proiecte &amp; Livrabile</span>
                  <span
                    title="Barele hașurate (Prep) arată task-urile programate înainte de startul oficial al proiectului"
                    className="rounded border border-dashed border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[9px] text-sky-300"
                  >
                    Prep Shadow
                  </span>
                </div>
                <div className="flex shrink-0" style={{ width: `${trackWidthPx}px` }}>
                  {timelineCols.map((col) => (
                    <div
                      key={col.key}
                      style={{ width: `${colWidth}px` }}
                      className={`relative shrink-0 border-r py-2 text-center font-mono text-[10px] ${
                        col.isYearStart
                          ? 'border-l-2 border-l-indigo-400/60 border-r-white/[0.03] bg-indigo-500/[0.06]'
                          : 'border-r-white/[0.03]'
                      } ${
                        col.isCurrent
                          ? 'font-semibold text-emerald-400'
                          : col.isWeekend
                            ? 'bg-white/[0.015] text-zinc-600'
                            : ''
                      }`}
                    >
                      <div>{col.label}</div>
                      {col.subLabel && (
                        <div
                          className={`text-[9px] ${
                            col.isYearStart ? 'font-bold text-indigo-300' : 'text-zinc-600'
                          }`}
                        >
                          {col.subLabel}
                        </div>
                      )}
                      {col.isCurrent && (
                        <div className="mx-auto mt-0.5 h-1 w-1 rounded-full bg-emerald-400" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Load Heatmap */}
              {showLoadHeatmap && (
                <div className="flex border-b border-white/[0.06] bg-[#121419] text-[10px]">
                  <div
                    style={{ width: `${LEFT_COL_WIDTH}px` }}
                    className="sticky left-0 z-20 shrink-0 border-r border-white/[0.06] bg-[#121419] px-5 py-1.5 text-zinc-400"
                  >
                    Capacitate (task-uri / interval)
                  </div>
                  <div className="flex shrink-0" style={{ width: `${trackWidthPx}px` }}>
                    {columnLoads.map(({ col, count, hours }) => {
                      const style =
                        count === 0
                          ? 'text-zinc-700'
                          : hours >= 16 || count >= 5
                            ? 'bg-rose-500/20 text-rose-300 font-semibold'
                            : hours >= 8 || count >= 3
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/10 text-emerald-300';

                      return (
                        <button
                          key={`load-${col.key}`}
                          type="button"
                          style={{ width: `${colWidth}px` }}
                          onClick={() => setInspectedColKey(col.key)}
                          className={`shrink-0 border-r border-white/[0.03] py-1 text-center font-mono transition hover:brightness-125 ${style}`}
                        >
                          {count > 0 ? `${count}` : '·'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SWIMLANE 1: CORE TEAM */}
              {coreTeamProjects.length > 0 && (
                <div>
                  {scopeFilter === 'all' && !selectedProjectFromNav && (
                    <div className="border-b border-amber-500/15 bg-amber-500/[0.05] text-[11px]">
                      <div className="sticky left-0 z-20 flex w-fit items-center gap-3 px-5 py-1.5">
                        <span className="font-medium text-amber-300">
                          ✦ Core Team · Proiecte coordonate direct ({coreTeamProjects.length})
                        </span>
                      </div>
                    </div>
                  )}
                  {coreTeamProjects.map((proj) => renderProjectTimelineRows(proj))}
                </div>
              )}

              {/* SWIMLANE 2: PROIECTE DEPARTAMENTE ALUMNI */}
              {alumniProjects.length > 0 && (
                <div>
                  {scopeFilter === 'all' &&
                    !selectedProjectFromNav &&
                    coreTeamProjects.length > 0 && (
                      <div className="border-y border-white/[0.06] bg-white/[0.02] text-[11px]">
                        <div className="sticky left-0 z-20 flex w-fit items-center gap-3 px-5 py-1.5">
                          <span className="font-medium text-zinc-300">
                            ◎ Proiecte Departamente Alumni ({alumniProjects.length})
                          </span>
                        </div>
                      </div>
                    )}
                  {alumniProjects.map((proj) => renderProjectTimelineRows(proj))}
                </div>
              )}

              {/* SWIMLANE 3: TASK-URI AD-HOC / FĂRĂ PROIECT */}
              {!selectedProjectFromNav && (
                <div className="border-t border-white/[0.06]">
                  <div className="bg-white/[0.02] text-[11px]">
                    <div className="sticky left-0 z-20 flex w-[310px] items-center justify-between px-5 py-2">
                      <button
                        type="button"
                        onClick={() => setStandaloneExpanded((e) => !e)}
                        className="flex items-center gap-2 font-medium text-zinc-300 hover:text-white"
                      >
                        <span className="text-zinc-500">{standaloneExpanded ? '▾' : '▸'}</span>
                        <span>⚡ Task-uri Ad-hoc ({standaloneTasks.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setInlineAdhocOpen((o) => !o);
                          setStandaloneExpanded(true);
                        }}
                        className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] text-zinc-300 transition hover:bg-white/[0.12] hover:text-white"
                      >
                        + Ad-hoc
                      </button>
                    </div>
                  </div>

                  {inlineAdhocOpen && (
                    <form
                      onSubmit={handleCreateAdhocTask}
                      className="sticky left-0 z-20 grid max-w-5xl gap-2 border-t border-white/[0.05] bg-[#14161C] px-8 py-2.5 text-xs sm:grid-cols-[1fr_150px_185px_185px_auto]"
                    >
                      <input
                        type="text"
                        autoFocus
                        required
                        value={adhocTitle}
                        onChange={(e) => setAdhocTitle(e.target.value)}
                        placeholder="Task rapid fără proiect (ex: Sunat partener, verificat formular)..."
                        className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1 text-zinc-100 focus:outline-none"
                      />
                      <select
                        value={adhocDept}
                        onChange={(e) => setAdhocDept(e.target.value as DepartmentKey)}
                        className="rounded-lg border border-white/[0.08] bg-[#0F1014] px-2 py-1 text-zinc-200"
                      >
                        {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                          <option key={k} value={k}>
                            {DEPARTMENTS[k].label}
                          </option>
                        ))}
                      </select>
                      <AlumniSearchPicker
                        people={people}
                        tasks={tasks}
                        value={adhocAssigneeId}
                        onChange={setAdhocAssigneeId}
                        onPersonCreated={onRefresh}
                        placeholder="Responsabil..."
                      />
                      <CalendarRangePicker
                        startDate={adhocStart}
                        endDate={adhocEnd}
                        onChange={(s, e) => {
                          setAdhocStart(s);
                          setAdhocEnd(e);
                        }}
                        alignRight
                      />
                      <div className="flex gap-1">
                        <button
                          type="submit"
                          className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white"
                        >
                          Adaugă
                        </button>
                        <button
                          type="button"
                          onClick={() => setInlineAdhocOpen(false)}
                          className="rounded-lg px-2 py-1 text-zinc-500 hover:text-zinc-200"
                        >
                          ✕
                        </button>
                      </div>
                    </form>
                  )}

                  {standaloneExpanded &&
                    (standaloneTasks.length === 0 ? (
                      <div className="sticky left-0 w-fit px-8 py-4 text-[11px] text-zinc-600">
                        Niciun task fără proiect în acest filtru. Poți crea unul rapid cu{' '}
                        <strong>+ Ad-hoc</strong>.
                      </div>
                    ) : (
                      standaloneTasks.map((t) => renderTaskAndSubtasksRows(t, true))
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. KANBAN BOARD */}
      {viewMode === 'kanban' && (
        <div className="flex-1 overflow-x-auto p-5">
          <div className="mx-auto grid min-w-[920px] max-w-6xl grid-cols-4 gap-4">
            {KANBAN_COLUMNS.map((col) => {
              const colTasks = visibleTasks.filter(
                (t) => t.status === col.id && !t.parent_task_id
              );

              return (
                <div
                  key={col.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedTaskId) {
                      updateTaskField(draggedTaskId, { status: col.id });
                      setDraggedTaskId(null);
                    }
                  }}
                  className="flex min-h-[500px] flex-col rounded-2xl bg-white/[0.02] p-3"
                >
                  <div className="mb-3 flex items-center justify-between px-1 text-xs">
                    <div className="flex items-center gap-2 font-medium text-zinc-300">
                      <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                      <span>{col.label}</span>
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2">
                    {colTasks.map((t) => {
                      const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
                      const prio = PRIORITY_META[t.priority || 'medium'];
                      const proj = t.project_id ? projectMap.get(t.project_id) : null;
                      const assignee = t.assignee_id ? personMap.get(t.assignee_id) : null;

                      return (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(t.id)}
                          onClick={() => onOpenTaskModal(t)}
                          className="cursor-pointer rounded-xl border border-white/[0.06] bg-[#16181F] p-3 text-xs transition hover:border-white/[0.15]"
                        >
                          <div className="flex items-center justify-between text-[10px] text-zinc-400">
                            <span className="inline-flex items-center gap-1.5">
                              <span className={`h-1.5 w-1.5 rounded-full ${dept.dotBg}`} />
                              {dept.label}
                            </span>
                            <span className={prio.badgeText}>{prio.label}</span>
                          </div>

                          <p className="mt-2 font-medium text-zinc-100">{t.title}</p>

                          <p className="mt-1 truncate text-[11px] text-zinc-500">
                            {proj
                              ? `${proj.is_core_team ? '✦ ' : ''}${proj.title}`
                              : '⚡ Task ad-hoc'}
                          </p>

                          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-500">
                            <span>{assignee ? assignee.full_name : 'Nealocat'}</span>
                            {t.deadline && <span className="font-mono">{t.deadline.slice(5)}</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. CALENDAR VIEW CONTINUU (INFINITE VERTICAL SCROLL PE LUNI & ANI) */}
      {viewMode === 'calendar' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Bară rapidă Calendar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#13151A] px-5 py-2.5 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-medium text-zinc-200">
                Calendar Continuu ({infiniteCalendarMonths[0]?.year} –{' '}
                {infiniteCalendarMonths[infiniteCalendarMonths.length - 1]?.year})
              </span>
              {outlookEvents.length > 0 && (
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] text-indigo-300">
                  {outlookEvents.length} evenimente Outlook
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (calendarScrollRef.current) {
                    pendingCalPrependHeightRef.current =
                      calendarScrollRef.current.scrollHeight;
                  }
                  setCalRange((prev) => ({ ...prev, startOffset: prev.startOffset - 6 }));
                }}
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
              >
                ↑ +6 luni trecut
              </button>
              <button
                type="button"
                onClick={scrollCalendarToToday}
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
              >
                Azi
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalRange((prev) => ({ ...prev, endOffset: prev.endOffset + 6 }))
                }
                className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
              >
                ↓ +6 luni viitor
              </button>
            </div>
          </div>

          <div
            ref={calendarScrollRef}
            onScroll={handleCalendarScroll}
            className="min-h-0 flex-1 overflow-y-auto px-5 py-4"
          >
            <div className="mx-auto max-w-6xl space-y-6">
              {infiniteCalendarMonths.map((monthBlock) => {
                const isCurrentMonth = monthBlock.offset === 0;
                const isJan = monthBlock.month === 0;

                return (
                  <section
                    key={monthBlock.key}
                    data-month-offset={monthBlock.offset}
                    className="space-y-2"
                  >
                    <div
                      className={`sticky top-0 z-10 flex items-center justify-between rounded-xl border px-4 py-2 backdrop-blur-md ${
                        isCurrentMonth
                          ? 'border-emerald-500/30 bg-[#121a18]/90 text-emerald-300'
                          : isJan
                            ? 'border-indigo-400/30 bg-[#151726]/90 text-indigo-200'
                            : 'border-white/[0.06] bg-[#14161D]/90 text-zinc-200'
                      }`}
                    >
                      <h3 className="text-sm font-semibold">
                        {MONTHS_FULL[monthBlock.month]} {monthBlock.year}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px]">
                        {isCurrentMonth && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Luna curentă
                          </span>
                        )}
                        {isJan && !isCurrentMonth && (
                          <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
                            An nou · {monthBlock.year}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#13151A]">
                      {['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'].map(
                        (d) => (
                          <div
                            key={`${monthBlock.key}-${d}`}
                            className="border-b border-r border-white/[0.05] py-1.5 text-center text-[10px] font-medium text-zinc-500"
                          >
                            {d}
                          </div>
                        )
                      )}

                      {monthBlock.cells.map((iso, idx) => {
                        if (!iso) {
                          return (
                            <div
                              key={`empty-${monthBlock.key}-${idx}`}
                              className="min-h-[96px] border-b border-r border-white/[0.04] bg-black/20"
                            />
                          );
                        }

                        const dayTasks = visibleTasks.filter((t) => {
                          const s = t.start_date || t.deadline;
                          const e = t.deadline || s;
                          return Boolean(s && e && iso >= s && iso <= e);
                        });

                        const dayProjectsStartOrEnd = visibleProjects.filter(
                          (p) => p.start_date === iso || p.deadline === iso
                        );

                        const dayOutlook = outlookEvents.filter((ev) => {
                          if (ev.isAppSyncedTask) return false;
                          const s = ev.start.slice(0, 10);
                          const e = ev.end ? ev.end.slice(0, 10) : s;
                          return Boolean(s && iso >= s && iso <= e);
                        });

                        const isToday = iso === todayIso;

                        return (
                          <div
                            key={iso}
                            className={`min-h-[96px] border-b border-r border-white/[0.04] p-1.5 text-xs ${
                              isToday
                                ? 'bg-emerald-500/[0.08] ring-1 ring-inset ring-emerald-500/35'
                                : ''
                            }`}
                          >
                            <div
                              className={`mb-1 flex items-center justify-between font-mono text-[11px] ${
                                isToday ? 'font-bold text-emerald-400' : 'text-zinc-500'
                              }`}
                            >
                              <span>{Number(iso.slice(8, 10))}</span>
                              {isToday && (
                                <span className="text-[9px] uppercase text-emerald-400">Azi</span>
                              )}
                            </div>

                            <div className="space-y-1">
                              {dayProjectsStartOrEnd.slice(0, 2).map((p) => (
                                <button
                                  key={`p-${p.id}-${iso}`}
                                  type="button"
                                  onClick={() => openProjectDrawer(p)}
                                  className="block w-full truncate rounded-md border border-amber-400/25 bg-amber-500/15 px-1.5 py-0.5 text-left text-[10px] font-medium text-amber-200 hover:bg-amber-500/25"
                                >
                                  {p.start_date === iso ? '▶ ' : '🏁 '}
                                  {p.title}
                                </button>
                              ))}

                              {dayOutlook.slice(0, 2).map((ev) => (
                                <a
                                  key={ev.id}
                                  href={ev.onlineMeetingUrl || ev.webLink || '#'}
                                  target={ev.onlineMeetingUrl || ev.webLink ? '_blank' : undefined}
                                  rel="noopener noreferrer"
                                  className="block truncate rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-200 hover:bg-indigo-500/25"
                                >
                                  {!ev.isAllDay ? `${ev.start.slice(11, 16)} ` : ''}
                                  {ev.subject}
                                </a>
                              ))}

                              {dayTasks.slice(0, 3).map((t) => {
                                const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
                                return (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => onOpenTaskModal(t)}
                                    className="flex w-full items-center gap-1.5 truncate rounded-md bg-white/[0.05] px-1.5 py-0.5 text-left text-[10px] text-zinc-200 hover:bg-white/[0.1]"
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${dept.dotBg}`}
                                    />
                                    <span className="truncate">{t.title}</span>
                                  </button>
                                );
                              })}

                              {dayTasks.length > 3 && (
                                <div className="px-1 text-[9px] text-zinc-500">
                                  +{dayTasks.length - 3} alte task-uri
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <div className="py-4 text-center text-[11px] text-zinc-500">
                Derulează mai jos ca să încarci automat următoarele luni...
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. LIST / TABLE VIEW */}
      {viewMode === 'database' && (
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/[0.06] bg-[#13151A]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.06] text-[11px] text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Titlu</th>
                  <th className="px-4 py-3 font-medium">Proiect</th>
                  <th className="px-4 py-3 font-medium">Prioritate</th>
                  <th className="px-4 py-3 font-medium">Responsabil</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {visibleTasks.map((t) => {
                  const prio = PRIORITY_META[t.priority || 'medium'];
                  const dept = DEPARTMENTS[t.department] || DEPARTMENTS.Board;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onOpenTaskModal(t)}
                      className="cursor-pointer transition hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-2.5 font-medium text-zinc-200">
                        <span className="inline-flex items-center gap-2">
                          <span className={`h-1.5 w-1.5 rounded-full ${dept.dotBg}`} />
                          {t.parent_task_id ? '↳ ' : ''}
                          {t.title}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-500">
                        {t.project_id ? projectMap.get(t.project_id)?.title || '-' : '⚡ Ad-hoc'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-[11px] ${prio.badgeText}`}>{prio.label}</span>
                      </td>
                      <td className="px-4 py-2.5 text-zinc-400">
                        {t.assignee_id ? personMap.get(t.assignee_id)?.full_name : 'Nealocat'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-400">
                        {t.status}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-500">
                        {t.deadline || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROJECT DETAIL SIDE DRAWER */}
      {selectedProject && (
        <div className="fixed inset-y-3 right-3 z-40 flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#15171D] shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerIsCoreTeam((c) => !c);
                  setDrawerDetailsDirty(true);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  drawerIsCoreTeam
                    ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {drawerIsCoreTeam ? '✦ Core Team' : '◎ Alumni Dept'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerNeedsPmSync((v) => !v);
                  setDrawerDetailsDirty(true);
                }}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  drawerNeedsPmSync
                    ? 'border-violet-400/40 bg-violet-500/20 text-violet-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {drawerNeedsPmSync ? '💬 De vorbit cu Vlad (PM)' : '💬 Vlad (PM)'}
              </button>

              <span className="font-mono text-xs font-semibold text-emerald-400">
                {selectedProject.progress}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onAskAiContext(
                    `Analizează proiectul „${selectedProject.title}” (${
                      selectedProject.is_core_team ? 'Core Team' : 'Alumni'
                    }, progres ${selectedProject.progress}%, deadline ${
                      selectedProject.deadline || 'nesetat'
                    }): ce task-uri sunt blocate și ce pași recomanzi?`
                  )
                }
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/[0.08]"
              >
                ✦ Ask AI
              </button>
              <button
                type="button"
                onClick={() => handleDeleteProject(selectedProject.id)}
                className="rounded-lg border border-rose-500/20 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/15"
              >
                Șterge
              </button>
              <button
                type="button"
                onClick={() => setSelectedProjectId(null)}
                className="rounded-lg px-2 py-1 text-xs text-zinc-500 hover:text-zinc-200"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            <div className="space-y-2.5">
              <input
                type="text"
                value={drawerTitle}
                onChange={(e) => {
                  setDrawerTitle(e.target.value);
                  setDrawerDetailsDirty(true);
                }}
                className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] px-3.5 py-2 text-base font-semibold text-zinc-100 focus:border-white/[0.2] focus:outline-none"
              />

              <textarea
                rows={3}
                value={drawerDesc}
                onChange={(e) => {
                  setDrawerDesc(e.target.value);
                  setDrawerDetailsDirty(true);
                }}
                placeholder="Descrierea proiectului, obiective, link folder Drive / Notion..."
                className="w-full rounded-xl border border-white/[0.07] bg-[#0F1014] p-3 leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
              />
            </div>

            <div className="grid gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">
                  Responsabil Proiect
                </label>
                <AlumniSearchPicker
                  people={people}
                  tasks={tasks}
                  value={drawerOwnerId}
                  onChange={(id) => {
                    setDrawerOwnerId(id);
                    setDrawerDetailsDirty(true);
                  }}
                  onPersonCreated={onRefresh}
                />
                {drawerOwnerId && personMap.get(drawerOwnerId) && (
                  <p className="mt-1 text-[10px] text-zinc-400">
                    Dept. responsabil:{' '}
                    <span className="font-medium text-zinc-200">
                      {DEPARTMENTS[personMap.get(drawerOwnerId)!.department]?.label}
                    </span>{' '}
                    ({personMap.get(drawerOwnerId)!.role})
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">
                  Departament Proiect
                </label>
                <select
                  value={drawerDept}
                  onChange={(e) => {
                    setDrawerDept(e.target.value as DepartmentKey);
                    setDrawerDetailsDirty(true);
                  }}
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                >
                  {(Object.keys(DEPARTMENTS) as DepartmentKey[]).map((k) => (
                    <option key={k} value={k}>
                      {DEPARTMENTS[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">
                  Perioadă oficială (Start → Deadline)
                </label>
                <CalendarRangePicker
                  startDate={drawerStart}
                  endDate={drawerDeadline}
                  onChange={(s, e) => {
                    setDrawerStart(s);
                    setDrawerDeadline(e);
                    setDrawerDetailsDirty(true);
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">Status</label>
                <select
                  value={drawerStatus}
                  onChange={(e) => {
                    setDrawerStatus(e.target.value as Project['status']);
                    setDrawerDetailsDirty(true);
                  }}
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                >
                  <option value="active">Activ</option>
                  <option value="planned">Planificat</option>
                  <option value="on_hold">În așteptare</option>
                  <option value="completed">Finalizat</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-zinc-500">
                  Dependință (Depinde de alt proiect)
                </label>
                <select
                  value={drawerBlockedByProjectId || ''}
                  onChange={(e) => {
                    setDrawerBlockedByProjectId(e.target.value || null);
                    setDrawerDetailsDirty(true);
                  }}
                  className="w-full rounded-lg border border-white/[0.08] bg-[#0F1014] px-2.5 py-1.5 text-zinc-200"
                >
                  <option value="">Fără dependință</option>
                  {projects
                    .filter((p) => p.id !== selectedProject.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.progress}%)
                      </option>
                    ))}
                </select>
              </div>

              {drawerDetailsDirty && (
                <div className="flex justify-end sm:col-span-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveProjectDrawer}
                    className="rounded-lg bg-zinc-100 px-3.5 py-1.5 font-medium text-zinc-900 hover:bg-white"
                  >
                    {busy ? 'Salvez...' : 'Salvează detaliile proiectului'}
                  </button>
                </div>
              )}
            </div>

            {(() => {
              const projItems = tasks.filter(
                (t) => t.project_id === selectedProject.id && !t.parent_task_id
              );
              const doneCount = projItems.filter(
                (t) =>
                  t.status === 'done' ||
                  (t.type === 'milestone' && t.is_milestone_approved)
              ).length;
              const totalHours = projItems.reduce(
                (acc, t) => acc + Number(t.estimated_hours || 0),
                0
              );

              return (
                <div className="space-y-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-400">
                      Progres automat: {doneCount}/{projItems.length} livrabile · {totalHours}h
                      estimate
                    </span>
                    <span className="font-mono font-semibold text-emerald-400">
                      {selectedProject.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${selectedProject.progress}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-zinc-200">
                  Task-uri &amp; Milestone-uri (
                  {
                    tasks.filter(
                      (t) => t.project_id === selectedProject.id && !t.parent_task_id
                    ).length
                  }
                  )
                </h4>
                <button
                  type="button"
                  onClick={() => setDrawerAddingTask((a) => !a)}
                  className="rounded-lg bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.14]"
                >
                  + Adaugă task
                </button>
              </div>

              {drawerAddingTask && (
                <form
                  onSubmit={handleCreateDrawerTask}
                  className="space-y-2 rounded-xl border border-white/[0.08] bg-[#0F1014] p-3"
                >
                  <div className="flex gap-1.5">
                    <select
                      value={drawerNewTaskType}
                      onChange={(e) =>
                        setDrawerNewTaskType(e.target.value as 'task' | 'milestone')
                      }
                      className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-zinc-200"
                    >
                      <option value="task">Task</option>
                      <option value="milestone">Milestone</option>
                    </select>
                    <input
                      type="text"
                      autoFocus
                      required
                      value={drawerNewTaskTitle}
                      onChange={(e) => setDrawerNewTaskTitle(e.target.value)}
                      placeholder="Titlu task sau prep task..."
                      className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-100 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <AlumniSearchPicker
                      people={people}
                      tasks={tasks}
                      value={drawerNewTaskAssignee}
                      onChange={setDrawerNewTaskAssignee}
                      onPersonCreated={onRefresh}
                      placeholder="Responsabil..."
                    />
                    <CalendarRangePicker
                      startDate={drawerNewTaskDeadline}
                      endDate={drawerNewTaskDeadline}
                      onChange={(_, end) => setDrawerNewTaskDeadline(end)}
                      alignRight
                    />
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDrawerAddingTask(false)}
                      className="px-2.5 py-1 text-[11px] text-zinc-500"
                    >
                      Anulează
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-zinc-100 px-3 py-1 text-[11px] font-medium text-zinc-900"
                    >
                      Salvează task
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-white/[0.05]">
                {tasks.filter(
                  (t) => t.project_id === selectedProject.id && !t.parent_task_id
                ).length === 0 ? (
                  <p className="py-4 text-center text-zinc-500">
                    Niciun task definit încă în acest proiect.
                  </p>
                ) : (
                  tasks
                    .filter((t) => t.project_id === selectedProject.id && !t.parent_task_id)
                    .map((t) => {
                      const assignee = t.assignee_id ? personMap.get(t.assignee_id) : null;
                      const isBlocked = Boolean(
                        t.blocked_by_id && taskMap.get(t.blocked_by_id)?.status !== 'done'
                      );
                      const subs = tasks.filter((s) => s.parent_task_id === t.id);

                      return (
                        <div
                          key={t.id}
                          className="group flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={t.status === 'done'}
                              onChange={() => toggleTaskDoneQuick(t)}
                              className="h-3.5 w-3.5 cursor-pointer rounded accent-emerald-500"
                            />
                            <button
                              type="button"
                              onClick={() => onOpenTaskModal(t)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div
                                className={`truncate font-medium group-hover:text-white ${
                                  t.status === 'done'
                                    ? 'text-zinc-500 line-through'
                                    : 'text-zinc-200'
                                }`}
                              >
                                {t.type === 'milestone'
                                  ? t.is_milestone_approved
                                    ? '🟢 '
                                    : '🟡 '
                                  : isBlocked
                                    ? '🔒 '
                                    : ''}
                                {t.title}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-zinc-500">
                                <span>
                                  {assignee
                                    ? `${assignee.full_name} (${DEPARTMENTS[assignee.department]?.label})`
                                    : 'Nealocat'}
                                </span>
                                {subs.length > 0 && (
                                  <span>
                                    · ↳ {subs.filter((s) => s.status === 'done').length}/
                                    {subs.length} subtask-uri
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {t.deadline && (
                              <span className="font-mono text-[10px] text-zinc-500">
                                {t.deadline.slice(5)}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenTaskModal(t)}
                              className="rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
                              title="Deschide detalii task"
                            >
                              ↗
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-medium text-zinc-300">Update-uri &amp; Notițe Proiect</h4>
              <form onSubmit={addProjectNote} className="space-y-2">
                <textarea
                  rows={2}
                  value={drawerNoteText}
                  onChange={(e) => setDrawerNoteText(e.target.value)}
                  placeholder="Scrie un update de status..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#0F1014] p-2.5 text-zinc-100 placeholder-zinc-600 focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
                    <input
                      type="checkbox"
                      checked={drawerNoteAiMem}
                      onChange={(e) => setDrawerNoteAiMem(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Memorie AI</span>
                  </label>
                  <button
                    type="submit"
                    disabled={!drawerNoteText.trim() || busy}
                    className="rounded-lg bg-zinc-100 px-3 py-1 font-medium text-zinc-900 hover:bg-white disabled:opacity-40"
                  >
                    Adaugă
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {projectNotes
                  .filter((n) => n.project_id === selectedProject.id)
                  .map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3"
                    >
                      <div className="text-[10px] text-zinc-500">
                        {new Date(n.created_at).toLocaleDateString('ro-RO')}
                      </div>
                      <p className="mt-1 text-zinc-200">{n.content}</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}