'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ZOOM_CONFIG } from '../components/workspace/constants';
import { buildTimelineColumns, createTimelineScale } from '../components/workspace/timeline-math';
import type { TimelineColumn, WorkspaceMode, ZoomScale } from '../components/workspace/types';

/** Timeline-ul fără capete: zoom, fereastra de coloane și scroll-ul orizontal. */
export function useInfiniteTimeline(todayIso: string | null, viewMode: WorkspaceMode) {
  const [zoomScale, setZoomScale] = useState<ZoomScale>('year');
  const [timelineRange, setTimelineRange] = useState<{ past: number; future: number }>({
    past: ZOOM_CONFIG.year.initPast,
    future: ZOOM_CONFIG.year.initFuture,
  });
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const pendingTimelineScrollDeltaRef = useRef<number>(0);
  const timelineExtendLockRef = useRef<number>(0);
  const shouldScrollToTodayRef = useRef<boolean>(true);

  const colWidth = ZOOM_CONFIG[zoomScale].colWidth;

  const timelineCols = useMemo<TimelineColumn[]>(
    () => buildTimelineColumns(todayIso, zoomScale, timelineRange),
    [todayIso, zoomScale, timelineRange]
  );

  const { trackWidthPx, dateToPx, computeSpanPx } = createTimelineScale(
    timelineCols,
    colWidth,
    todayIso
  );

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

  return {
    zoomScale,
    colWidth,
    timelineCols,
    trackWidthPx,
    dateToPx,
    computeSpanPx,
    todayLinePx,
    timelineScrollRef,
    handleTimelineScroll,
    handleZoomChange,
    scrollTimelineToToday,
    scrollTimelineBy,
  };
}

export type Timeline = ReturnType<typeof useInfiniteTimeline>;
