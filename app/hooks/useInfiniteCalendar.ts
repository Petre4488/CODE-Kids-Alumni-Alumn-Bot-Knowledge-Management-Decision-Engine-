'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WorkspaceMode } from '../components/workspace/types';

/** Calendarul fără capete: lunile încărcate și scroll-ul vertical. */
export function useInfiniteCalendar(todayIso: string | null, viewMode: WorkspaceMode) {
  const [calRange, setCalRange] = useState<{ startOffset: number; endOffset: number }>({
    startOffset: -2,
    endOffset: 11,
  });
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const pendingCalPrependHeightRef = useRef<number | null>(null);
  const calExtendLockRef = useRef<number>(0);
  const calInitialScrollDoneRef = useRef<boolean>(false);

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

  function loadMorePast() {
    if (calendarScrollRef.current) {
      pendingCalPrependHeightRef.current =
        calendarScrollRef.current.scrollHeight;
    }
    setCalRange((prev) => ({ ...prev, startOffset: prev.startOffset - 6 }));
  }

  function loadMoreFuture() {
    setCalRange((prev) => ({ ...prev, endOffset: prev.endOffset + 6 }));
  }

  return {
    infiniteCalendarMonths,
    calendarScrollRef,
    handleCalendarScroll,
    scrollCalendarToToday,
    loadMorePast,
    loadMoreFuture,
  };
}

export type InfiniteCalendar = ReturnType<typeof useInfiniteCalendar>;
