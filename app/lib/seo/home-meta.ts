import {
  normalizePostI18nLocale,
  type PostI18nLocale,
} from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

import { toPostOgLocale } from './post-meta';

const BOUTLET_SITE_ORIGIN = 'https://www.boutlet.io';
const HOME_LOCALES: PostI18nLocale[] = ['ko', 'en', 'ja'];

/** 홈 locale 경로: /en | /ko | /ja (그 외 null — `/` 는 기본/x-default) */
export function getHomeUrlLocale(pathname: string): PostI18nLocale | null {
  const segment = pathname.replace(/\/+$/, '') || '/';
  if (segment === '/en') return 'en';
  if (segment === '/ko') return 'ko';
  if (segment === '/ja') return 'ja';
  return null;
}

export function getHomePath(locale?: PostI18nLocale | null): string {
  // hreflang/canonical 용: ko·기본은 `/`
  if (!locale || locale === 'ko') return '/';
  return `/${locale}`;
}

/** 현재 접속 페이지 URL (/en|/ko|/ja 는 해당 경로, `/` 는 origin) */
export function getHomePageUrl(
  urlLocale: PostI18nLocale | null,
  siteOrigin = BOUTLET_SITE_ORIGIN,
): string {
  if (urlLocale) return `${siteOrigin}/${urlLocale}`;
  return siteOrigin;
}

export function getHomeAbsoluteUrl(
  locale?: PostI18nLocale | null,
  siteOrigin = BOUTLET_SITE_ORIGIN,
): string {
  const path = getHomePath(locale);
  return path === '/' ? siteOrigin : `${siteOrigin}${path}`;
}

/** 홈 페이지 표시 locale (URL locale 우선, 없으면 ko) */
export function resolveHomePageLocale(
  urlLocale: PostI18nLocale | null,
  fallbackLang?: string | null,
): PostI18nLocale {
  if (urlLocale) return urlLocale;
  return normalizePostI18nLocale(fallbackLang ?? 'ko') ?? 'ko';
}

/** og:locale + og:locale:alternate */
export function buildHomeOgLocaleMetaTags(pageLocale: PostI18nLocale) {
  const pageOg = toPostOgLocale(pageLocale);
  const tags: Array<{ property: string; content: string }> = [
    { property: 'og:locale', content: pageOg },
  ];
  for (const locale of HOME_LOCALES) {
    const og = toPostOgLocale(locale);
    if (og === pageOg) continue;
    tags.push({ property: 'og:locale:alternate', content: og });
  }
  return tags;
}

/** hreflang: x-default=/ , ko=/ , en=/en , ja=/ja */
export function buildHomeHreflangMetaTags(siteOrigin = BOUTLET_SITE_ORIGIN) {
  return [
    {
      tagName: 'link' as const,
      rel: 'alternate' as const,
      hrefLang: 'x-default',
      href: siteOrigin,
    },
    {
      tagName: 'link' as const,
      rel: 'alternate' as const,
      hrefLang: 'en',
      href: `${siteOrigin}/en`,
    },
    {
      tagName: 'link' as const,
      rel: 'alternate' as const,
      hrefLang: 'ja',
      href: `${siteOrigin}/ja`,
    },
    {
      tagName: 'link' as const,
      rel: 'alternate' as const,
      hrefLang: 'ko',
      href: `${siteOrigin}/ko`,
    },
  ];
}

type BuildHomeMetaTagsArgs = {
  title: string;
  description: string;
  pageLocale: PostI18nLocale;
  urlLocale: PostI18nLocale | null;
  siteOrigin?: string;
};

/** 홈(및 /en|/ko|/ja)용 메타 — canonical은 항상 `/`, og:url은 현재 페이지 */
export function buildHomeMetaTags({
  title,
  description,
  pageLocale,
  urlLocale,
  siteOrigin = BOUTLET_SITE_ORIGIN,
}: BuildHomeMetaTagsArgs) {
  const pageUrl = getHomePageUrl(urlLocale, siteOrigin);
  const canonicalUrl = siteOrigin;

  return [
    { title },
    { name: 'description', content: description },
    {
      tagName: 'link' as const,
      rel: 'canonical',
      href: canonicalUrl,
    },
    ...buildHomeHreflangMetaTags(siteOrigin),
    { property: 'og:url', content: pageUrl },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    {
      property: 'og:image',
      content: 'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
    },
    ...buildHomeOgLocaleMetaTags(pageLocale),
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: 'Boutlet' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:site', content: '@boutlet' },
    { name: 'twitter:url', content: pageUrl },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    {
      name: 'twitter:image',
      content: 'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
    },
    { name: 'robots', content: 'index,follow' },
  ];
}
