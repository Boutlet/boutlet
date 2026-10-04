import { uiMessages } from './messages';

export type UiLanguage = 'en' | 'ja' | 'ko';
export type UiParams = Record<string, string | number | null | undefined>;
export const uiLanguage = (language?: string): UiLanguage => {
  const locale = language?.toLowerCase().split('-')[0];
  return locale === 'ja' || locale === 'ko' ? locale : 'en';
};
export const browserUiLanguage = () =>
  typeof document === 'undefined' ? 'en' : document.documentElement.lang;
export function createUiTranslator(language?: string) {
  const lang = uiLanguage(language);
  return (key: string, params: UiParams = {}): string => {
    const [namespace, name] = key.split('.');
    const dictionary = uiMessages[lang] as Record<string, Record<string, string>>;
    const template = dictionary[namespace]?.[name] ?? key;
    return template.replace(/\{\{(\w+)\}\}/g, (match, name) =>
      params[name] == null ? match : String(params[name]),
    );
  };
}
/** Non-React client callbacks may use the current document language. SSR callers pass it explicitly. */
export function uiText(
  key: string,
  params: UiParams = {},
  language = browserUiLanguage(),
) {
  return createUiTranslator(language)(key, params);
}
