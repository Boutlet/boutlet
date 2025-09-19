/* eslint-disable func-call-spacing */
import { useCallback, useEffect, useRef } from 'react';

/** 예: type Status = "idle" | "loading" | "open" | "closed"; */
type Primitive = string | number | symbol;

type WaitResult = 'ok' | 'timeout' | 'cancelled';

type Checker<S> = (next: S, prev: S | undefined) => boolean;

interface WaitOptions<S> {
  /** 이미 조건을 만족하면 즉시 resolve (기본값: true) */
  resolveIfAlready?: boolean;
  /** ms 단위 타임아웃. 넘기면 "timeout"으로 resolve (기본값: 없음) */
  timeoutMs?: number;
  /** 한 번 조건 만족하면 자동 해제(기본). false면 다음 변환에도 유지 (보통 true 권장) */
  once?: boolean;
  /** 간단케이스: 특정 값(들)을 기다리기. checker 대신 사용 */
  target?: S | S[];
}

/**
 * 재사용 가능한 상태 대기 훅
 * - status가 변할 때마다 대기자(checker)를 검사해 조건 만족 시 resolve("ok")
 * - 동시에 여러 wait 호출 가능
 * - 다양한 조건(특정 값, 여러 값, 커스텀 predicate) 대응
 */
export function useWaitForStatus<S extends Primitive>(status: S) {
  const prevRef = useRef<S>(null);
  const waitersRef = useRef(
    new Set<{
      checker: Checker<S>;
      resolve: (v: WaitResult) => void;
      timeoutId?: ReturnType<typeof setTimeout>;
      once: boolean;
    }>(),
  );

  // status 변경 감지
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = status;

    if (waitersRef.current.size === 0) return;

    for (const w of Array.from(waitersRef.current)) {
      if (w.checker(status, prev)) {
        w.resolve('ok');
        if (w.timeoutId) clearTimeout(w.timeoutId);
        if (w.once !== false) {
          waitersRef.current.delete(w);
        }
      }
    }
  }, [status]);

  // 컴포넌트 언마운트 시 남은 대기자 정리
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      for (const w of waitersRef.current) {
        w.resolve('cancelled');
        if (w.timeoutId) clearTimeout(w.timeoutId);
      }
      waitersRef.current.clear();
    };
  }, []);

  /**
   * 대기 시작 함수
   * - target / checker 둘 중 하나로 조건 정의
   * - 여러 번 호출해도 각각 독립적으로 동작
   */
  const waitFor = useCallback(
    (
      arg?: WaitOptions<S> | Checker<S>, // shorthand: 바로 predicate 넘기기
    ): Promise<WaitResult> => {
      // 옵션 정규화
      let checker: Checker<S>;
      let resolveIfAlready = true;
      let timeoutMs: number | undefined;
      let once = true;

      if (typeof arg === 'function') {
        checker = arg as Checker<S>;
      } else {
        const opts = (arg ?? {}) as WaitOptions<S>;
        resolveIfAlready = opts.resolveIfAlready ?? true;
        timeoutMs = opts.timeoutMs;
        once = opts.once ?? true;

        if (opts.target !== undefined) {
          const set = new Set(Array.isArray(opts.target) ? opts.target : [opts.target]);
          checker = (next) => set.has(next);
        } else {
          // target이 없고 checker도 없으면 기본: 'open'을 기다린다고 가정할 수도 있지만
          // 범용 훅이므로 안전하게 "절대 참이 아닌" checker로 둡니다.
          checker = () => false;
          if (process.env.NODE_ENV !== 'production') {
            console.warn(
              '[useWaitForStatus] No target/checker provided; pass target or a predicate checker.',
            );
          }
        }
      }

      // 이미 만족이면 즉시 resolve
      if (resolveIfAlready && checker(status, prevRef.current)) {
        return Promise.resolve('ok');
      }

      return new Promise<WaitResult>((resolve) => {
        const waiter = { checker, resolve, once } as {
          checker: Checker<S>;
          resolve: (v: WaitResult) => void;
          timeoutId?: ReturnType<typeof setTimeout>;
          once: boolean;
        };

        if (timeoutMs && timeoutMs > 0) {
          waiter.timeoutId = setTimeout(() => {
            resolve('timeout');
            waitersRef.current.delete(waiter);
          }, timeoutMs);
        }

        waitersRef.current.add(waiter);
      });
    },
    [status],
  );

  /**
   * 큐의 모든 대기자를 취소하고 비웁니다.
   * - 필요 시 수동 초기화용
   */
  const cancelAll = useCallback(() => {
    for (const w of waitersRef.current) {
      w.resolve('cancelled');
      if (w.timeoutId) clearTimeout(w.timeoutId);
    }
    waitersRef.current.clear();
  }, []);

  return { waitFor, cancelAll };
}
