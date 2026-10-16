/** Keep document locales independent from the application's UI translation bundle. */
export const DOCS_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
] as const;

export type DocsLocale = (typeof DOCS_LOCALES)[number]['code'];

export const DEFAULT_DOCS_LOCALE: DocsLocale = 'en';

export function isDocsLocale(value: unknown): value is DocsLocale {
  return DOCS_LOCALES.some(({ code }) => code === value);
}

export function resolveDocsLocale(value: unknown): DocsLocale {
  if (typeof value !== 'string') return DEFAULT_DOCS_LOCALE;
  const language = value.trim().toLowerCase().split(/[-_]/)[0];
  return isDocsLocale(language) ? language : DEFAULT_DOCS_LOCALE;
}
