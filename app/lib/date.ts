import 'dayjs/locale/ko';
import 'dayjs/locale/ja';

import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
dayjs.extend(relativeTime);

dayjs.extend(utc);
dayjs.extend(timezone);

dayjs.locale('ko', {
  relativeTime: {
    future: '%s 후',
    past: '%s 전',
    s: '%d초', // ← 기본은 "몇 초"인데 숫자 표현으로 변경
    m: '1분',
    mm: '%d분',
    h: '1시간',
    hh: '%d시간',
    d: '1일',
    dd: '%d일',
    M: '1개월',
    MM: '%d개월',
    y: '1년',
    yy: '%d년',
  },
});

dayjs.locale('en', {
  relativeTime: {
    future: 'in %s',
    past: '%s ago',
    s: '%d sec', // ← "a few seconds" → "%d seconds"
    m: '1 min',
    mm: '%d min',
    h: '1 hour',
    hh: '%d hours',
    d: '1 day',
    dd: '%d days',
    M: '1 month',
    MM: '%d months',
    y: '1 year',
    yy: '%d years',
  },
});

dayjs.locale('ja', {
  relativeTime: {
    future: '%s後',
    past: '%s前',
    s: '%d秒', // ← "数秒" → "%d秒"
    m: '1分',
    mm: '%d分',
    h: '1時間',
    hh: '%d時間',
    d: '1日',
    dd: '%d日',
    M: '1ヶ月',
    MM: '%dヶ月',
    y: '1年',
    yy: '%d年',
  },
});

type TimeAgoOptions = {
  /** 최소 단위 (기본: 'minute') */
  minUnit?: 'minute' | 'second';
  /** 1분 미만일 때 커스텀 라벨 */
  subMinuteLabel?: {
    past?: string; // 기본값: ko='방금 전', en='just now', ja='たった今'
    future?: string; // 기본값: ko='잠시 후', en='soon',     ja='まもなく'
  };
  /** 켜면 과거 시점도 항상 future 라벨만 보여줌(카운트다운형) */
  forceFutureLabel?: boolean; // default false
};

/**
 * 과거/미래 상대 시각을 로케일에 맞춰 반환
 * - minUnit='minute'일 때 1분 미만은 subMinuteLabel 사용
 * - minUnit='second'일 때 초 단위까지 표기(로케일 규칙에 따름)
 */

export const getTimeAgo = (
  date: Date | string | dayjs.Dayjs,
  locale: string = 'en',
  options: TimeAgoOptions = {},
) => {
  const originalLocale = dayjs.locale();
  const { minUnit = 'minute', subMinuteLabel, forceFutureLabel = false } = options;

  const defaultsByLocale = {
    ko: { past: '방금 전', future: '잠시 후' },
    en: { past: 'just now', future: 'soon' },
    ja: { past: 'たった今', future: 'まもなく' },
  } as const;

  try {
    dayjs.locale(locale);
    const now = dayjs();
    const target = dayjs(date);
    const diffMs = target.diff(now); // >0: 미래, <0: 과거
    const absMs = Math.abs(diffMs);
    const future = diffMs > 0;

    const fallback = (defaultsByLocale as any)[locale] ?? defaultsByLocale.en;
    const labelPast = subMinuteLabel?.past ?? fallback.past;
    const labelFuture = subMinuteLabel?.future ?? fallback.future;

    // ✅ 카운트다운 플래그: 과거면 무조건 future 라벨만
    if (!future && forceFutureLabel) {
      return labelFuture;
    }

    if (minUnit === 'minute') {
      // 1분 미만은 초를 무시하고 라벨로 처리
      if (absMs < 60_000) {
        return future ? labelFuture : labelPast;
      }
      // 분 단위 반올림 표기
      const minutes = Math.round(absMs / 60_000);
      const roundedTarget = future
        ? now.add(minutes, 'minute')
        : now.subtract(minutes, 'minute');
      return future ? now.to(roundedTarget) : roundedTarget.from(now);
    }

    // minUnit === 'second' : 초 단위까지 표기
    const seconds = Math.round(absMs / 1000);
    if (seconds === 0) {
      return future ? labelFuture : forceFutureLabel ? labelFuture : labelPast;
    }
    const roundedSecTarget = future
      ? now.add(seconds, 'second')
      : now.subtract(seconds, 'second');
    return future ? now.to(roundedSecTarget) : roundedSecTarget.from(now);
  } finally {
    dayjs.locale(originalLocale);
  }
};

// * UTC 현재 시간
export const getNowUtc = () => {
  return dayjs().utc();
};

// * 타임존 현재 시간
export const getNowTz = (tz: string) => {
  return dayjs().tz(tz);
};

// * UTC 시간
export const toUtc = (date: Date | string | number | dayjs.Dayjs) => {
  return dayjs(date).utc();
};

// * 타임존 시간
export const toTz = (date: Date | string | number | dayjs.Dayjs, tz: string) => {
  return dayjs(date).tz(tz);
};
