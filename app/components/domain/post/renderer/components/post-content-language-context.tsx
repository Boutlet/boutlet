import { createContext, useContext } from 'react';

import { normalizePostLocale } from '~/common/utils/post-localization';

import type { PostContentTranslation } from '../types/post-renderer.types';

/** Language applies to author text, never the document's buttons or paywall UI. */
export const PostContentLanguageContext = createContext<
  PostContentTranslation | undefined
>(undefined);

export function getPostTextLanguage(
  sourceLanguage?: string | null,
  translatedLanguage?: string | null,
  translated = false,
) {
  return (
    (translated ? normalizePostLocale(translatedLanguage) : null) ??
    normalizePostLocale(sourceLanguage) ??
    ''
  );
}

export function usePostTextLanguage(translated: boolean) {
  const translation = useContext(PostContentLanguageContext);
  return translation
    ? getPostTextLanguage(translation.postLang, translation.locale, translated)
    : undefined;
}
