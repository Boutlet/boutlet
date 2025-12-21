import { useEffect, useRef, useState } from 'react';
type Msg<T = unknown> = { id?: string; event?: string; data: T };

export function useSSE<T = unknown>(url: string, callback?: (msg: Msg<T>) => void) {
  const [readyState, setReadyState] = useState<number>(2 /* CLOSED */);
  const [messages, setMessages] = useState<Msg<T>[]>([]);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return;
    }

    const es = new EventSource(url);
    esRef.current = es;

    const onOpen = () => setReadyState(es.readyState);
    const onErr = () => setReadyState(es.readyState);
    const onAny = (evt: MessageEvent) => {
      let parsed: any = evt.data;
      try {
        parsed = JSON.parse(evt.data);
      } catch (error) {
        console.error('SSE message parse error:', error);
      }
      const message = { id: (evt as any).lastEventId, event: evt.type, data: parsed };
      if (callback) {
        callback(message);
      }
      // 뒤에서 50개로 제한
      setMessages((prev) => [...prev, message].slice(-50));
    };

    es.addEventListener('open', onOpen);
    es.addEventListener('error', onErr);
    es.addEventListener('message', onAny);
    es.addEventListener('ready', onAny); // 서버의 커스텀 ready 이벤트

    return () => {
      es.close();
      setReadyState(EventSource.CLOSED);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return { readyState, messages };
}
