import 'dayjs/locale/ko';
import 'dayjs/locale/ja';

import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
dayjs.extend(relativeTime);

export const getTimeAgo = (date: Date | string | dayjs.Dayjs, locale: string = 'en') => {
  const originalLocale = dayjs.locale();
  try {
    dayjs.locale(locale);
    const now = dayjs();
    const target = dayjs(date);
    return target.from(now);
  } finally {
    dayjs.locale(originalLocale);
  }
};
