import { startTransition, useEffect, useRef, useState } from 'react';

import { isClient } from '~/lib/utils';

import { cachedTranslateText } from './cached-translate-text';
import type { SupportedLang } from './lang-utils';
import { TranslationCache } from './translation-cache';

// * IDB 기반 번역 캐시
// 앱 전역 싱글톤 캐시 인스턴스
let cache: TranslationCache | null = null;

export const getTranslationCache = () => {
  if (!isClient() && typeof indexedDB !== 'undefined') return null;
  if (!cache) {
    cache = new TranslationCache({
      provider: 'google',
      cacheVersion: 1,
      ttlMs: 90 * 24 * 60 * 60 * 1000,
      memoryMaxEntries: 1000,
    });
  }
  return cache;
};

export const useCachedTranslate = (text: string, lang?: SupportedLang) => {
  const [data, setData] = useState(text);
  const [isLoading, setIsLoading] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (!text || !lang) {
      startTransition(() => {
        setIsLoading(false);
        setData(text ?? '');
      });
      return;
    }

    const reqId = ++reqIdRef.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);

    (async () => {
      const out = await cachedTranslateText(text, lang);
      if (reqIdRef.current !== reqId) return;

      startTransition(() => {
        setData(out);
        setIsLoading(false);
      });
    })().catch(() => {
      if (reqIdRef.current !== reqId) return;
      startTransition(() => {
        setData(text);
        setIsLoading(false);
      });
    });
  }, [text, lang]);

  return [data, isLoading] as const;
};
