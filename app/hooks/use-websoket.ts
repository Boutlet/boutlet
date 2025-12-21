import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type WebSocketStatus = 'idle' | 'connecting' | 'open' | 'closing' | 'closed';

export interface UseWebSocketOptions<TSend = unknown, TRecv = unknown> {
  /** 연결 직후 초기화 콜백 (예: 인증 토큰 전송) */
  initialize?: (ws: WebSocket) => void;
  /** 메시지 수신 콜백 (최신성 보장) */
  onMessage?: (data: TRecv, ws: WebSocket) => void;
  /** 자동 재연결 여부 (기본 true) */
  autoReconnect?: boolean;
  /** 최대 재시도 횟수 (기본 무제한: Infinity) */
  maxRetries?: number;
  /** 백오프 시작(ms) 기본 500 */
  backoffInitialMs?: number;
  /** 백오프 상한(ms) 기본 10_000 */
  backoffMaxMs?: number;
  /** 재접속 지터(0~1) 기본 0.2 → 20% 랜덤 가감 */
  backoffJitterRatio?: number;
  /** 서버가 바이너리 프레임을 보낸다면 true → ArrayBuffer로 수신 */
  binary?: boolean;
  /** 수신 데이터 파서 (기본: text는 그대로, binary는 TextDecoder로 UTF-8) */
  parse?: (raw: string | ArrayBuffer) => TRecv;
  /** 송신 데이터 직렬화기 (기본: JSON.stringify 후 전송 / string이면 그대로) */
  serialize?: (data: TSend) => string | ArrayBufferLike | Blob;
  /** Heartbeat 간격(ms). 설정 시 해당 주기로 ping 메시지 전송 (서버 합의 필요) */
  heartbeatMs?: number;
  /** 프로토콜 문자열 (선택) */
  protocols?: string | string[];
}

interface UseWebSocketReturn<TSend = unknown, TRecv = unknown> {
  status: WebSocketStatus;
  error: Event | null;
  message: TRecv | null;
  send: (data: TSend) => boolean;
  connect: () => void; // 최초/수동 연결
  reconnect: () => void; // 강제 재연결(의지 on + 즉시 연결)
  close: (code?: number, reason?: string) => void; // 의지 off + 종료
  ws: WebSocket | null;
}

export function useWebSocket<TSend = unknown, TRecv = unknown>(
  url: string,
  {
    initialize,
    onMessage,
    autoReconnect = true,
    maxRetries = Infinity,
    backoffInitialMs = 500,
    backoffMaxMs = 10_000,
    backoffJitterRatio = 0.2,
    binary = false,
    parse,
    serialize,
    heartbeatMs,
    protocols,
  }: UseWebSocketOptions<TSend, TRecv> = {},
): UseWebSocketReturn<TSend, TRecv> {
  const [status, setStatus] = useState<WebSocketStatus>('idle');
  const [message, setMessage] = useState<TRecv | null>(null);
  const [error, setError] = useState<Event | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);

  // “연결 의지” 플래그: true면 비정상 종료 시 자동 재연결, false면 완전 정지
  const shouldConnectRef = useRef(false);

  // 최신 콜백 유지
  const initializeRef = useRef(initialize);
  const onMessageRef = useRef(onMessage);
  const parseRef = useRef(parse);
  const serializeRef = useRef(serialize);

  useEffect(() => {
    initializeRef.current = initialize;
  }, [initialize]);
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);
  useEffect(() => {
    parseRef.current = parse;
  }, [parse]);
  useEffect(() => {
    serializeRef.current = serialize;
  }, [serialize]);

  const defaultParse = useCallback((raw: string | ArrayBuffer): TRecv => {
    if (raw instanceof ArrayBuffer) {
      const text = new TextDecoder('utf-8').decode(raw);
      try {
        return JSON.parse(text) as TRecv;
      } catch {
        return text as unknown as TRecv;
      }
    } else {
      try {
        return JSON.parse(raw) as TRecv;
      } catch {
        return raw as unknown as TRecv;
      }
    }
  }, []);

  const defaultSerialize = useCallback((data: TSend) => {
    if (
      typeof data === 'string' ||
      data instanceof Blob ||
      ArrayBuffer.isView(data) ||
      data instanceof ArrayBuffer
    )
      return data as unknown as string | ArrayBufferLike | Blob;
    return JSON.stringify(data);
  }, []);

  const computeBackoff = useCallback(() => {
    const base = Math.min(backoffMaxMs, backoffInitialMs * 2 ** retryRef.current);
    const jitter = base * backoffJitterRatio * (Math.random() * 2 - 1);
    return Math.max(0, Math.floor(base + jitter));
  }, [backoffInitialMs, backoffMaxMs, backoffJitterRatio]);

  const clearRetryTimer = () => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  const clearHeartbeat = () => {
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  };

  const startHeartbeat = (ws: WebSocket) => {
    if (!heartbeatMs) return;
    clearHeartbeat();
    heartbeatTimerRef.current = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send('ping');
        } catch (error) {
          console.error('WebSocket heartbeat error:', error);
        }
      }
    }, heartbeatMs);
  };

  const cleanup = useCallback(() => {
    clearRetryTimer();
    clearHeartbeat();
    if (wsRef.current) {
      wsRef.current.removeEventListener('open', handleOpen);
      wsRef.current.removeEventListener('message', handleMessage as EventListener);
      wsRef.current.removeEventListener('close', handleClose);
      wsRef.current.removeEventListener('error', handleError);
      wsRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = useCallback(() => {
    // 이미 연결/연결중이면 무시
    const prev = wsRef.current?.readyState;
    if (prev === WebSocket.CONNECTING || prev === WebSocket.OPEN) return;

    cleanup();
    shouldConnectRef.current = true; // 연결 의지 ON
    setStatus('connecting');
    setError(null);

    const ws = new WebSocket(url, protocols);
    wsRef.current = ws;
    if (binary) ws.binaryType = 'arraybuffer';

    ws.addEventListener('open', handleOpen);
    ws.addEventListener('message', handleMessage as EventListener);
    ws.addEventListener('close', handleClose);
    ws.addEventListener('error', handleError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, binary, protocols, cleanup]);

  function handleOpen(this: WebSocket, _ev: Event) {
    setStatus('open');
    retryRef.current = 0;
    clearRetryTimer();
    startHeartbeat(this);
    initializeRef.current?.(this);
  }

  function handleMessage(this: WebSocket, ev: MessageEvent<string | ArrayBuffer>) {
    const parser = parseRef.current || defaultParse;
    const data = parser(ev.data);
    setMessage(data);
    onMessageRef.current?.(data, this);
  }

  function handleClose(_ev: CloseEvent) {
    setStatus('closed');
    clearHeartbeat();

    // 의지가 없으면(수동 종료 등) 자동 재연결하지 않음
    if (!shouldConnectRef.current) return;

    if (autoReconnect && retryRef.current < maxRetries) {
      const delay = computeBackoff();
      retryTimerRef.current = window.setTimeout(() => {
        retryRef.current += 1;
        connect();
      }, delay);
    }
  }

  function handleError(ev: Event) {
    setError(ev);
    try {
      wsRef.current?.close();
    } catch (error) {
      console.error('WebSocket close error:', error);
    }
  }

  // 언마운트 시 정리만 — 자동 연결 없음(수동 시작)
  useEffect(() => {
    return () => {
      shouldConnectRef.current = false;
      cleanup();
    };
  }, [cleanup]);

  const send = useCallback(
    (data: TSend) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      const serializer = serializeRef.current || defaultSerialize;
      ws.send(serializer(data));
      return true;
    },
    [defaultSerialize],
  );

  const reconnect = useCallback(() => {
    retryRef.current = 0;
    shouldConnectRef.current = true; // 의지 ON
    connect();
  }, [connect]);

  const close = useCallback((code?: number, reason?: string) => {
    // 완전 정지: 의지 OFF → 자동 재연결 중단
    shouldConnectRef.current = false;
    clearRetryTimer();
    wsRef.current?.close(code, reason);
  }, []);

  return useMemo(
    () => ({
      status,
      error,
      message,
      send,
      connect, // 외부에서 최초 연결 트리거
      reconnect,
      close,
      ws: wsRef.current,
    }),
    [status, error, message, send, connect, reconnect, close],
  );
}
