import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useEffect, useRef, useState } from 'react';

import { getTimeAgo } from '~/lib/date';

type TimeAgoOptions = Parameters<typeof getTimeAgo>[2];
type DateLike = Date | string | Dayjs;

const MS = 1000;
const MIN = 60_000;

/** getTimeAgo와 동일한 정책(반올림/라벨)을 가정하고, 다음 변경 시점까지의 ms를 구한다 */
function nextUpdateDelayMs(target: dayjs.Dayjs, options: TimeAgoOptions = {}): number {
  const now = dayjs();
  const future = target.isAfter(now);
  const absMs = Math.abs(target.diff(now));
  const minUnit = options.minUnit ?? 'minute';

  // 문서가 곧바로 바뀌길 원하는 경우의 안전 하한 (최소 지연 200ms)
  const MIN_DELAY = 200;

  if (minUnit === 'second') {
    // 초 단위 모드: 1초마다, "벽시계 초" 경계에 정렬
    const msIntoSecond = now.millisecond();
    const toNextSec = MS - msIntoSecond || MS;
    return Math.max(toNextSec, MIN_DELAY);
  }

  // minUnit === 'minute'
  // 1) 1분 미만: 커스텀 라벨 구간 → 정확히 60초 경계에서 "1분 전/후"로 전환
  if (absMs < MIN) {
    return Math.max(MIN - absMs, MIN_DELAY);
  }

  // 2) 1분 이상: getTimeAgo는 "분"을 반올림(Math.round)하므로,
  //    현재 반올림된 분(M)이 바뀌는 임계점은:
  //    - 과거(시간 증가): (M + 0.5)분
  //    - 미래(시간 감소): (M - 0.5)분
  const minutesRounded = Math.round(absMs / MIN);
  const bucketCenterMs = minutesRounded * MIN;
  const thresholdMs = future
    ? Math.max(0, bucketCenterMs - 0.5 * MIN) // 감소 방향 → 아래쪽 임계
    : bucketCenterMs + 0.5 * MIN; // 증가 방향 → 위쪽 임계

  // 지금(absMs)에서 해당 임계까지 이동하는 데 걸리는 시간
  const delta = Math.abs(absMs - thresholdMs);

  // 만약 이미 임계에 매우 근접하면(부동소수 안전) 다음 분 임계로 이동
  const EPS = 5; // ms
  const safeDelta =
    delta <= EPS
      ? future
        ? MIN
        : MIN // 다음 임계까지 1분
      : delta;

  return Math.max(safeDelta, MIN_DELAY);
}

export function useTimeAgo(
  date: DateLike,
  locale: string = 'en',
  options: TimeAgoOptions = {},
) {
  const [text, setText] = useState(() => getTimeAgo(date, locale, options));
  const timeoutRef = useRef<number | null>(null);
  const targetRef = useRef(dayjs(date));

  // 가시성 상태 추적
  const visibleRef = useRef(
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  );

  const clear = () => {
    if (timeoutRef.current != null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const schedule = () => {
    clear();
    const delay = nextUpdateDelayMs(targetRef.current, options);
    timeoutRef.current = window.setTimeout(tick, delay);
  };

  const tick = () => {
    if (!visibleRef.current) return; // 비가시면 갱신 보류
    setText(getTimeAgo(targetRef.current, locale, options));
    // 다음 경계로 재예약
    schedule();
  };

  useEffect(() => {
    // 입력이 바뀌면 즉시 표시를 갱신하고, 다음 경계로 재예약
    targetRef.current = dayjs(date);
    setText(getTimeAgo(targetRef.current, locale, options));
    if (typeof window === 'undefined') return;

    schedule();

    const onVisibility = () => {
      const visible = document.visibilityState === 'visible';
      visibleRef.current = visible;
      if (visible) {
        // 보이는 순간 즉시 동기 갱신 + 재예약(드리프트 방지)
        setText(getTimeAgo(targetRef.current, locale, options));
        schedule();
      } else {
        clear();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // options 객체 안정화를 위해 필요 시 memoize 하거나 JSON stringify 사용
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, locale, JSON.stringify(options)]);

  return text;
}
