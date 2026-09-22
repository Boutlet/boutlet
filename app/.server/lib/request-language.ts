import { resolveAcceptLanguage } from 'resolve-accept-language';

import {
  Currency,
  DEFAULT_CURRENCY,
  DEFAULT_LANGUAGE,
  Language,
  LANGUAGES,
} from '~/common/config';

// Shared by request preferences; locale dictionary loading never reads headers.
export function getAcceptLanguage(request: Request): Language {
  const header = request.headers.get('accept-language');
  const resolved = header
    ? resolveAcceptLanguage(header, LANGUAGES, DEFAULT_LANGUAGE)
    : DEFAULT_LANGUAGE;
  const language = typeof resolved === 'string' ? resolved : DEFAULT_LANGUAGE;
  return language.split('-')[0] as Language;
}

function browserLanguage(header: string): Language | null {
  const resolved = resolveAcceptLanguage(header, LANGUAGES, DEFAULT_LANGUAGE);
  const code = (typeof resolved === 'string' ? resolved : DEFAULT_LANGUAGE).split('-')[0];
  if (code !== Language.EN && code !== Language.JA && code !== Language.KO) return null;
  const mentioned = header
    .toLowerCase()
    .split(',')
    .some((part) => {
      const tag = part.split(';')[0]?.trim() ?? '';
      return tag === code || tag.startsWith(`${code}-`);
    });
  return mentioned ? (code as Language) : null;
}

/** Map a browser Accept-Language header to the initial currency. Unsupported or missing headers stay USD. */
export function currencyForAcceptLanguage(header?: string | null): Currency {
  const language = header?.trim() ? browserLanguage(header) : null;
  switch (language) {
    case Language.JA:
      return Currency.JPY;
    case Language.KO:
      return Currency.KRW;
    default:
      return DEFAULT_CURRENCY;
  }
}
