import { useCallback, useEffect, useRef } from 'react';

/** Mark only items that remain at least half visible for 600 ms, in small batches. */
export function useNotificationReader(
  unreadIds: string[],
  onRead: (ids: string[]) => Promise<void>,
  root: Element | null,
) {
  const elements = useRef(new Map<string, HTMLLIElement>());
  const unreadKey = unreadIds.join(',');
  const handler = useRef(onRead);
  const observer = useRef<IntersectionObserver | null>(null);
  const cancelPending = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    handler.current = onRead;
  }, [onRead]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const unread = new Set(unreadKey ? unreadKey.split(',') : []);
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const visible = new Set<string>();
    const pending = new Set<string>();
    const reading = new Set<string>();
    let batch: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const cancel = (id: string) => {
      clearTimeout(timers.get(id));
      timers.delete(id);
      pending.delete(id);
    };
    cancelPending.current = (id) => {
      visible.delete(id);
      cancel(id);
    };
    const schedule = (id: string) => {
      if (document.hidden || timers.has(id) || reading.has(id) || !unread.has(id)) return;
      timers.set(
        id,
        setTimeout(() => {
          timers.delete(id);
          if (!visible.has(id) || document.hidden) return;
          pending.add(id);
          if (batch) return;
          batch = setTimeout(() => {
            batch = undefined;
            const ids = [...pending].filter((id) => visible.has(id));
            pending.clear();
            if (disposed || document.hidden || !ids.length) return;
            ids.forEach((id) => reading.add(id));
            void handler.current(ids).catch(() => {
              ids.forEach((id) => reading.delete(id));
            });
          }, 60);
        }, 600),
      );
    };
    const current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.notificationId;
          if (!id) continue;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            visible.add(id);
            schedule(id);
          } else {
            visible.delete(id);
            cancel(id);
          }
        }
      },
      { root, threshold: [0, 0.5] },
    );
    observer.current = current;
    elements.current.forEach((element) => current.observe(element));
    const visibility = () => {
      if (document.hidden) {
        timers.forEach(clearTimeout);
        timers.clear();
        pending.clear();
      } else visible.forEach(schedule);
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      cancelPending.current = () => {};
      current.disconnect();
      observer.current = null;
      timers.forEach(clearTimeout);
      clearTimeout(batch);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [unreadKey, root]);
  const callbacks = useRef(new Map<string, (element: HTMLLIElement | null) => void>());
  return useCallback((id: string) => {
    let callback = callbacks.current.get(id);
    if (!callback) {
      callback = (element: HTMLLIElement | null) => {
        const previous = elements.current.get(id);
        if (previous) {
          observer.current?.unobserve(previous);
          cancelPending.current(id);
        }
        if (element) {
          elements.current.set(id, element);
          observer.current?.observe(element);
        } else elements.current.delete(id);
      };
      callbacks.current.set(id, callback);
    }
    return callback;
  }, []);
}
