'use client';

import { useEffect, useRef, useState } from 'react';
import type { GanttExportRange, GanttExportTheme } from '../lib/gantt-export/types';

/** Popover-ul de export Gantt: opțiunile rămân și când ieși din Timeline. */
export function useExportOptions() {
  const [exportOpen, setExportOpen] = useState(false);
  const exportPopoverRef = useRef<HTMLDivElement>(null);
  const [exportTheme, setExportTheme] = useState<GanttExportTheme>('light');
  const [exportRange, setExportRange] = useState<GanttExportRange>('auto');
  const [exportIncludeTasks, setExportIncludeTasks] = useState<boolean>(true);

  useEffect(() => {
    function onOutsideClick(e: MouseEvent) {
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

  return {
    exportOpen,
    setExportOpen,
    exportPopoverRef,
    exportTheme,
    setExportTheme,
    exportRange,
    setExportRange,
    exportIncludeTasks,
    setExportIncludeTasks,
  };
}

export type ExportOptions = ReturnType<typeof useExportOptions>;
