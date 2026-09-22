import 'dayjs/locale/ja';
import 'dayjs/locale/ko';

import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

import { uiLanguage } from '~/lib/i18n/translate';
import enDate from '~/locales/en/shared/date.json';
import jaDate from '~/locales/ja/shared/date.json';
import koDate from '~/locales/ko/shared/date.json';
dayjs.extend(relativeTime);

dayjs.extend(utc);
dayjs.extend(timezone);

// Register both dictionaries without changing dayjs' global locale.
dayjs.locale('ko', { relativeTime: koDate.relativeTime }, true);
dayjs.locale('ja', { relativeTime: jaDate.relativeTime }, true);
dayjs.locale('en', { relativeTime: enDate.relativeTime }, true);

const dateCopy = {
  en: enDate,
  ja: jaDate,
  ko: koDate,
} as const;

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
  const language = uiLanguage(locale);
  const { minUnit = 'minute', subMinuteLabel, forceFutureLabel = false } = options;

  const fallback = dateCopy[language];
  const now = dayjs().locale(language);
  const target = dayjs(date).locale(language);
  const diffMs = target.diff(now); // >0: 미래, <0: 과거
  const absMs = Math.abs(diffMs);
  const future = diffMs > 0;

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
