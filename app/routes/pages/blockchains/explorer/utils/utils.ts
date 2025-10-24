import 'dayjs/locale/ko';
import 'dayjs/locale/ja';
import 'dayjs/locale/en';

import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';

dayjs.extend(duration);

export function formatAverageBlockTime(seconds: number, lang: 'en' | 'ko' | 'ja' = 'en') {
  const d = dayjs.duration(seconds, 'seconds');
  const minutes = Math.floor(d.asMinutes());
  const secs = Math.floor(d.seconds());

  switch (lang) {
    case 'ko': {
      if (minutes >= 1) {
        return `${minutes}분 ${secs}초`;
      }
      return `${secs}초`;
    }

    case 'ja': {
      if (minutes >= 1) {
        return `${minutes}分 ${secs}秒`;
      }
      return `${secs}秒`;
    }

    case 'en':
    default: {
      if (minutes >= 1) {
        return `${minutes} min ${secs} sec`;
      }
      return `${secs} sec`;
    }
  }
}
