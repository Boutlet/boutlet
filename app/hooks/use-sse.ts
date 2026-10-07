import { useEffect, useRef } from 'react';

type Msg<T = unknown> = { id?: string; event?: string; data: T };

export function useSSE<T = unknown>(
  url: string,
  callback?: (msg: Msg<T>) => void,
  enabled = true,
) {
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    const es = new EventSource(url);
    esRef.current = es;

    const onAny = (evt: MessageEvent) => {
      let parsed: unknown = evt.data;

      try {
        parsed = JSON.parse(evt.data);
      } catch (error) {
        console.error('SSE message parse error:', error);
      }

      callback?.({
        id: (evt as MessageEvent & { lastEventId?: string }).lastEventId,
        event: evt.type,
        data: parsed as T,
      });
    };

    es.addEventListener('message', onAny);
    es.addEventListener('ready', onAny);

    return () => {
      es.close();
    };
  }, [url, callback, enabled]);

  return {
    eventSourceRef: esRef,
  };
}
