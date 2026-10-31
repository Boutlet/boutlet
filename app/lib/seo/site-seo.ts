import { OG_LOCALES } from '~/common/config';
import {
  getHomeCanonicalVariants,
  HOME_DEFAULT_LOCALE,
  resolveHomeLocaleRoute,
} from '~/common/utils/site-home-locale';
import {
  getLocalizedSitePath,
  getSitePathLanguage,
  isLocalizedSitePath,
  stripSitePathLanguage,
} from '~/lib/i18n/site-path';
import { uiLanguage } from '~/lib/i18n/translate';

import { BOUTLET_SITE_ORIGIN } from './constants';

const SITE_LOCALES = ['en', 'ja', 'ko'] as const;

/** Keep the entity's canonical path and carry only the request's explicit UI locale. */
export function getSitePageSeoUrl(basePath: string, requestPath: string): string {
  const pathname = new URL(basePath, BOUTLET_SITE_ORIGIN).pathname;
  const locale = getSitePathLanguage(requestPath);
  const path = locale ? getLocalizedSitePath(pathname, locale) : pathname;
  return new URL(path, BOUTLET_SITE_ORIGIN).href;
}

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
  const home = resolveHomeLocaleRoute(parsed.pathname, language);
  const locale =
    home?.locale ?? getSitePathLanguage(parsed.pathname) ?? uiLanguage(language ?? 'en');
  const basePath = stripSitePathLanguage(getLocalizedSitePath(parsed.pathname, locale));
  // Home's neutral entry redirects to one of three canonical locale URLs. Other
  // public routes keep their existing neutral navigation and locale variants.
  const canonicalPath =
    home?.canonicalPath ??
    (getSitePathLanguage(parsed.pathname)
      ? getLocalizedSitePath(basePath, locale)
      : basePath);
  const canonicalUrl = new URL(canonicalPath, BOUTLET_SITE_ORIGIN).href;
  return {
    locale,
    canonicalUrl,
    alternateUrls: indexable
      ? [
          ...(home
            ? getHomeCanonicalVariants().map(({ locale: hrefLang, path }) => ({
                hrefLang,
                href: new URL(path, BOUTLET_SITE_ORIGIN).href,
              }))
            : SITE_LOCALES.map((hrefLang) => ({
                hrefLang,
                href: new URL(
                  getLocalizedSitePath(basePath, hrefLang),
                  BOUTLET_SITE_ORIGIN,
                ).href,
              }))),
          {
            hrefLang: 'x-default',
            href: new URL(
              home ? `/${HOME_DEFAULT_LOCALE}` : basePath,
              BOUTLET_SITE_ORIGIN,
            ).href,
          },
        ]
      : [],
    ogAlternateLocales: indexable
      ? SITE_LOCALES.filter((value) => value !== locale).map((value) => OG_LOCALES[value])
      : [],
  };
}
