import { useCallback, useEffect, useRef } from 'react';

interface UseNotificationReadObserverOptions {
  threshold?: number;
  rootMargin?: string;
  delayMs?: number;
  rootRef?: React.RefObject<Element | null>;
  rootEl?: Element | null;
}

interface UseNotificationReadObserverArgs {
  unreadIds: string[];
  onRead: (ids: string[]) => void;
  options?: UseNotificationReadObserverOptions;
}

const DEFAULT_THRESHOLD = 0.5;
const DEFAULT_DELAY_MS = 600;
const DEFAULT_ROOT_MARGIN = '0px';

export function useNotificationReadObserver({
  unreadIds,
  onRead,
  options = {},
}: UseNotificationReadObserverArgs) {
  const {
    threshold = DEFAULT_THRESHOLD,
    rootMargin = DEFAULT_ROOT_MARGIN,
    delayMs = DEFAULT_DELAY_MS,
    rootRef,
    rootEl,
  } = options;

  const unreadIdSetRef = useRef(new Set<string>());
  const onReadRef = useRef(onRead);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const elementByIdRef = useRef(new Map<string, Element>());
  const idByElementRef = useRef(new WeakMap<Element, string>());
  const pendingTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const readIdsRef = useRef(new Set<string>());

  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  useEffect(() => {
    unreadIdSetRef.current = new Set(unreadIds);
  }, [unreadIds]);

  const clearPendingTimer = useCallback((id: string) => {
    const timer = pendingTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      pendingTimersRef.current.delete(id);
    }
  }, []);

  const unobserveId = useCallback(
    (id: string) => {
      clearPendingTimer(id);
      const element = elementByIdRef.current.get(id);
      if (element && observerRef.current) {
        observerRef.current.unobserve(element);
      }
      elementByIdRef.current.delete(id);
    },
    [clearPendingTimer],
  );

  const markAsRead = useCallback(
    (id: string) => {
      if (readIdsRef.current.has(id)) return;
      readIdsRef.current.add(id);
      unobserveId(id);
      onReadRef.current([id]);
    },
    [unobserveId],
  );

  const scheduleRead = useCallback(
    (id: string) => {
      if (readIdsRef.current.has(id) || pendingTimersRef.current.has(id)) return;
      const timer = setTimeout(() => {
        pendingTimersRef.current.delete(id);
        markAsRead(id);
      }, delayMs);
      pendingTimersRef.current.set(id, timer);
    },
    [delayMs, markAsRead],
  );

  useEffect(() => {
    const isSupported = typeof IntersectionObserver !== 'undefined';
    if (!isSupported) return;

    const root = rootRef?.current ?? rootEl ?? null;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = idByElementRef.current.get(entry.target);
          if (!id || !unreadIdSetRef.current.has(id) || readIdsRef.current.has(id)) {
            continue;
          }

          if (entry.isIntersecting) {
            scheduleRead(id);
          } else {
            clearPendingTimer(id);
          }
        }
      },
      { threshold, rootMargin, root },
    );

    observerRef.current = observer;

    for (const [id, element] of elementByIdRef.current) {
      if (unreadIdSetRef.current.has(id) && !readIdsRef.current.has(id)) {
        observer.observe(element);
      }
    }

    return () => {
      observer.disconnect();
      observerRef.current = null;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      const pendingTimers = pendingTimersRef.current;
      for (const timer of pendingTimers.values()) {
        clearTimeout(timer);
      }
      pendingTimers.clear();
    };
  }, [threshold, rootMargin, rootRef, rootEl, scheduleRead, clearPendingTimer]);

  // unreadIds에서 제거된 id는 unobserve
  useEffect(() => {
    const unreadSet = unreadIdSetRef.current;
    for (const id of elementByIdRef.current.keys()) {
      if (!unreadSet.has(id) || readIdsRef.current.has(id)) {
        unobserveId(id);
      }
    }
  }, [unreadIds, unobserveId]);

  const observeCallbacksRef = useRef(
    new Map<string, (element: HTMLElement | null) => void>(),
  );

  const observe = useCallback(
    (id: string) => {
      const cached = observeCallbacksRef.current.get(id);
      if (cached) return cached;

      const callback = (element: HTMLElement | null) => {
        const prevElement = elementByIdRef.current.get(id);
        if (prevElement === element) return;

        if (prevElement) {
          observerRef.current?.unobserve(prevElement);
          elementByIdRef.current.delete(id);
          idByElementRef.current.delete(prevElement);
        }

        if (!element) {
          clearPendingTimer(id);
          return;
        }

        elementByIdRef.current.set(id, element);
        idByElementRef.current.set(element, id);

        if (
          unreadIdSetRef.current.has(id) &&
          !readIdsRef.current.has(id) &&
          observerRef.current
        ) {
          observerRef.current.observe(element);
        }
      };

      observeCallbacksRef.current.set(id, callback);
      return callback;
    },
    [clearPendingTimer],
  );

  return { observe };
}
