import { Language } from '~/common/config';

/** Scoped client requests keep explicit URL language independent of preference cookies. */
export const UI_LANGUAGE_HEADER = 'X-Boutlet-Language';
export function readUiLanguageHeader(headers: Headers): Language | null {
  const language = headers.get(UI_LANGUAGE_HEADER);
  return Object.values(Language).includes(language as Language)
    ? (language as Language)
    : null;
}
