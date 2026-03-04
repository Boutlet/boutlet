import translate from 'translate';

import { detectTextLang } from './lang-utils';
import { getTranslationCache } from './use-cached-translate';

export async function cachedTranslateText(
  text: string,
  targetLang: 'en' | 'ko' | 'ja' | 'zh',
) {
  const detected = detectTextLang(text, {
    majorityThreshold: 0.5,
    allowTopFallback: true,
    topMinRatio: 0.35,
  });

  // 감지가 target과 같으면 번역 스킵
  if (detected.lang !== 'unknown' && detected.lang === targetLang) {
    return text;
  }

  const cache = getTranslationCache();

  // SSR or IDB unavailable -> 그냥 번역
  if (!cache) {
    return translate(
      text,
      detected.lang !== 'unknown' ? { from: detected.lang, to: targetLang } : targetLang,
    );
  }

  // sourceLang은 감지 결과를 쓰되, unknown이면 'auto' 같은 값으로 통일(키 일관성)
  const sourceLangForKey = detected.lang === 'unknown' ? 'auto' : detected.lang;

  return cache.getOrTranslate({
    text,
    sourceLang: sourceLangForKey,
    targetLang,
    translateFn: async ({ text, targetLang }) =>
      translate(
        text,
        detected.lang !== 'unknown'
          ? { from: detected.lang, to: targetLang }
          : targetLang,
      ),
  });
}
