import { useEffect, useRef } from 'react';

const POLL_INTERVAL_MS = 30_000;

/** Refresh pending verdicts only while their image is in a foreground viewport. */
export function observePendingImageScan(
  element: HTMLDivElement,
  refresh: () => Promise<void> | void,
) {
  const document = element.ownerDocument;
  const Observer = document.defaultView?.IntersectionObserver;
  if (!Observer) return () => {};

  let disposed = false;
  let intersecting = false;
  let refreshing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const active = () =>
    !disposed && intersecting && document.visibilityState === 'visible';
  const clearTimer = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const poll = async () => {
    timer = undefined;
    if (!active() || refreshing) return;
    refreshing = true;
    try {
      await refresh();
    } catch {
      // A transient refresh failure should keep the current preview and retry later.
    } finally {
      refreshing = false;
      if (active()) timer = setTimeout(poll, POLL_INTERVAL_MS);
    }
  };
  const update = () => {
    if (!active()) clearTimer();
    else if (timer === undefined && !refreshing) void poll();
  };
  const observer = new Observer((entries) => {
    for (const entry of entries) {
      if (entry.target === element) intersecting = entry.isIntersecting;
    }
    update();
  });
  document.addEventListener('visibilitychange', update);
  observer.observe(element);

  return () => {
    disposed = true;
    clearTimer();
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}

export function usePendingImageScan({
  fileId,
  pending,
  onRefreshFile,
}: {
  fileId: string;
  pending: boolean;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
}) {
  const mediaRef = useRef<HTMLDivElement | null>(null);
  const refreshRef = useRef(onRefreshFile);
  const canRefresh = !!onRefreshFile;

  useEffect(() => {
    refreshRef.current = onRefreshFile;
  }, [onRefreshFile]);

  useEffect(() => {
    const element = mediaRef.current;
    if (!pending || !canRefresh || !element) return;
    return observePendingImageScan(element, () => refreshRef.current?.(fileId));
  }, [fileId, pending, canRefresh]);

  return mediaRef;
}
