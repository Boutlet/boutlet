import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/channels/categories.json';
import ko from '~/locales/ko/channels/categories.json';

/** Translate category codes, preserving unknown codes and the caller's localized fallback. */
export function getChannelCategoryLabels(
  categories: string[],
  fallback?: string,
  language = 'ko',
): string[] {
  const labelsByCode: Record<string, string> = uiLanguage(language) === 'en' ? en : ko;
  const labels = [
    ...new Set(categories.map((category) => labelsByCode[category] ?? category)),
  ];
  return labels.length ? labels : fallback ? [fallback] : [];
}
