'use client';

import { useState } from 'react';
import type { GanttExportTheme, GanttPageMode, GanttTaskScope } from '../lib/gantt-export/types';
import { DEPARTMENTS, type DepartmentKey } from '../lib/pmp-types';

export const ALL_DEPARTMENTS = Object.keys(DEPARTMENTS) as DepartmentKey[];

/** Dialogul de export Gantt: alegerile rămân și când ieși din Timeline. */
export function useExportOptions() {
  const [exportOpen, setExportOpen] = useState(false);
  const [exportTheme, setExportTheme] = useState<GanttExportTheme>('light');
  const [pageMode, setPageMode] = useState<GanttPageMode>('single');
  const [rangeMode, setRangeMode] = useState<'auto' | 'custom'>('auto');
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [departments, setDepartments] = useState<DepartmentKey[]>(ALL_DEPARTMENTS);
  const [excludedProjectIds, setExcludedProjectIds] = useState<string[]>([]);
  const [taskScope, setTaskScope] = useState<GanttTaskScope>('all');
  const [includeStandalone, setIncludeStandalone] = useState(true);
  // La prima deschidere pornim de la ce se vede pe ecran; după aceea păstrăm alegerile
  const [initialized, setInitialized] = useState(false);

  return {
    exportOpen,
    setExportOpen,
    exportTheme,
    setExportTheme,
    pageMode,
    setPageMode,
    rangeMode,
    setRangeMode,
    rangeFrom,
    setRangeFrom,
    rangeTo,
    setRangeTo,
    departments,
    setDepartments,
    excludedProjectIds,
    setExcludedProjectIds,
    taskScope,
    setTaskScope,
    includeStandalone,
    setIncludeStandalone,
    initialized,
    setInitialized,
  };
}

export type ExportOptions = ReturnType<typeof useExportOptions>;
