import { getPostPath } from '~/lib/utils';
import {
  normalizePostI18nLocale,
  type PostI18nLocale,
  readPostTitleI18n,
} from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

const BOUTLET_SITE_ORIGIN = 'https://www.boutlet.io';
const POST_I18N_LOCALES: PostI18nLocale[] = ['en', 'ko', 'ja'];

type PostLocaleMetaSource = {
  id: string;
  lang: string;
  lastLocalizedAt?: string | Date | null;
  i18n?: unknown;
  author: { handle: string };
};

/** Open Graph locale (e.g. ko_KR, en_US, ja_JP) */
export function toPostOgLocale(lang: string): string {
  const base = normalizePostI18nLocale(lang);
  if (base === 'ko') return 'ko_KR';
  if (base === 'en') return 'en_US';
  if (base === 'ja') return 'ja_JP';
  return 'en_US';
}

/**
 * 원문 locale + lastLocalizedAt 및 i18n.title 이 확인된 번역 locale 목록.
 * 번역이 없으면 원문 locale만 반환.
 */
export function getAvailablePostLocales(
  post: Pick<PostLocaleMetaSource, 'lang' | 'lastLocalizedAt' | 'i18n'>,
): PostI18nLocale[] {
  const postLocale = normalizePostI18nLocale(post.lang);
  const locales: PostI18nLocale[] = [];
  if (postLocale) locales.push(postLocale);

  if (!post.lastLocalizedAt) return locales;

  for (const locale of POST_I18N_LOCALES) {
    if (locale === postLocale) continue;
    if (readPostTitleI18n(post.i18n, locale)) {
      locales.push(locale);
    }
  }
  return locales;
}

/** og:locale + og:locale:alternate 메타 */
export function buildPostOgLocaleMetaTags(args: {
  post: Pick<PostLocaleMetaSource, 'lang' | 'lastLocalizedAt' | 'i18n'>;
  /** 현재 페이지 locale (URL locale 우선) */
  pageLang: string;
}) {
  const { post, pageLang } = args;
  const available = getAvailablePostLocales(post);
  const pageOgLocale = toPostOgLocale(pageLang);
  const tags: Array<{ property: string; content: string }> = [
    { property: 'og:locale', content: pageOgLocale },
  ];

  // 번역이 확인된 경우에만 alternate 추가 (현재 페이지 locale 제외)
  if (available.length > 1) {
    for (const locale of available) {
      const ogLocale = toPostOgLocale(locale);
      if (ogLocale === pageOgLocale) continue;
      tags.push({ property: 'og:locale:alternate', content: ogLocale });
    }
  }

  return tags;
}

/** hreflang alternate + x-default link 메타 */
export function buildPostHreflangMetaTags(args: {
  post: PostLocaleMetaSource;
  siteOrigin?: string;
}) {
  const { post, siteOrigin = BOUTLET_SITE_ORIGIN } = args;
  const available = getAvailablePostLocales(post);
  const defaultHref = `${siteOrigin}${getPostPath(post)}`;

  const tags: Array<{
    tagName: 'link';
    rel: 'alternate';
    hreflang: string;
    href: string;
  }> = [
    {
      tagName: 'link',
      rel: 'alternate',
      hreflang: 'x-default',
      href: defaultHref,
    },
  ];

  // 번역이 확인된 경우에만 언어별 alternate 추가
  if (available.length > 1) {
    for (const locale of available) {
      tags.push({
        tagName: 'link',
        rel: 'alternate',
        hreflang: locale,
        href: `${siteOrigin}${getPostPath(post, locale)}`,
      });
    }
  }

  return tags;
}
