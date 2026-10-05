import { OG_LOCALES } from '~/common/config';
import {
  getLocalizedSitePath,
  getSitePathLanguage,
  isLocalizedSitePath,
  stripSitePathLanguage,
} from '~/lib/i18n/site-path';
import { uiLanguage } from '~/lib/i18n/translate';

import { BOUTLET_SITE_ORIGIN } from './constants';

const SITE_LOCALES = ['en', 'ja', 'ko'] as const;

/** Public template URLs share one policy between HTML metadata and JSON-LD. */
export function resolveSitePageSeo(url: string, language?: string, indexable = true) {
  let parsed: URL;
  try {
    parsed = new URL(url, BOUTLET_SITE_ORIGIN);
  } catch {
    return null;
  }
  if (parsed.origin !== BOUTLET_SITE_ORIGIN || !isLocalizedSitePath(parsed.pathname)) {
    return null;
  }
  const locale = getSitePathLanguage(parsed.pathname) ?? uiLanguage(language ?? 'en');
  const basePath = stripSitePathLanguage(getLocalizedSitePath(parsed.pathname, locale));
  // The neutral home keeps one identity while its displayed language is negotiated.
  const canonicalPath =
    parsed.pathname === '/' ? '/' : getLocalizedSitePath(basePath, locale);
  const canonicalUrl = new URL(canonicalPath, BOUTLET_SITE_ORIGIN).href;
  return {
    locale,
    canonicalUrl,
    alternateUrls: indexable
      ? [
          ...SITE_LOCALES.map((hrefLang) => ({
            hrefLang,
            href: new URL(getLocalizedSitePath(basePath, hrefLang), BOUTLET_SITE_ORIGIN)
              .href,
          })),
          { hrefLang: 'x-default', href: new URL(basePath, BOUTLET_SITE_ORIGIN).href },
        ]
      : [],
    ogAlternateLocales: indexable
      ? SITE_LOCALES.filter((value) => value !== locale).map((value) => OG_LOCALES[value])
      : [],
  };
}
