import { resolveAcceptLanguage } from 'resolve-accept-language';

import { DEFAULT_LANGUAGE, type Language, LANGUAGES } from '~/common/config';

// Shared by request preferences; locale dictionary loading never reads headers.
export function getAcceptLanguage(request: Request): Language {
  const header = request.headers.get('accept-language');
  const resolved = header
    ? resolveAcceptLanguage(header, LANGUAGES, DEFAULT_LANGUAGE)
    : DEFAULT_LANGUAGE;
  const language = typeof resolved === 'string' ? resolved : DEFAULT_LANGUAGE;
  return language.split('-')[0] as Language;
}
