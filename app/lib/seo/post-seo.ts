import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import {
  getPostTranslationSources,
  hasPostPreviewTranslation,
} from '~/components/domain/post/post-item/utils/post-translation';
import type {
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/components/domain/post/renderer/types/post-renderer.types';
import type { RenderFileCache } from '~/components/domain/post/renderer/types/post-renderer-resources.types';
import { readBlockI18nText } from '~/components/domain/post/renderer/utils/post-document-i18n';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { getPostPath, normalizeLocale, normalizeMetaText } from '~/lib/utils';

import { BOUTLET_SITE_ORIGIN, DEFAULT_SEO_IMAGE_URL } from './constants';
import { buildPageJsonLd, type JsonLdNode } from './json-ld';
import { getPostPublicAccess, isPaywallPubliclyAccessible } from './post-access';
import { getPostPublicText, postSourceLanguage } from './post-public-text';

export type PostSeoLocale = 'en' | 'ja' | 'ko';

type SeoFile = {
  mimeType?: string | null;
  publicUrl?: string | null;
  renderCache?: RenderFileCache | null;
};

type SeoImage = {
  url: string;
  alt: string;
  type?: string;
  width?: number;
  height?: number;
};

export type PostSeoData = {
  title: string;
  description: string;
  canonicalUrl: string;
  pageUrl: string;
  locale: PostSeoLocale;
  ogLocale: string;
  ogAlternateLocales: string[];
  alternateUrls: Array<{ hrefLang: string; href: string }>;
  image: SeoImage;
  robots: 'index,follow' | 'noindex,follow' | 'noindex,nofollow';
  article: {
    author?: string;
    publishedTime?: string;
    modifiedTime?: string;
    section?: string;
    tags: string[];
  };
  jsonLd: Record<string, unknown> | null;
};

const POST_SEO_LOCALES: PostSeoLocale[] = ['en', 'ja', 'ko'];
const POST_OG_LOCALES: Record<PostSeoLocale, string> = {
  en: 'en_US',
  ja: 'ja_JP',
  ko: 'ko_KR',
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function localizedText(value: unknown, locale: PostSeoLocale) {
  const raw = record(value)?.[locale];
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null;
}

function translatedSeoCopy(post: SafePost, locale: PostSeoLocale) {
  const i18n = record(post.i18n);
  return {
    title: localizedText(i18n?.title, locale),
    description: localizedText(i18n?.previewText, locale),
  };
}

export function getAvailablePostSeoLocales(
  post: SafePost,
  paywallsByKey?: RenderPaywallsByKey,
): PostSeoLocale[] {
  const original = normalizeLocale(post.lang) ?? 'ko';
  const locales = new Set<PostSeoLocale>([original]);
  for (const locale of POST_SEO_LOCALES) {
    if (locale === original) continue;
    const source = getPostTranslationSources(post, locale, paywallsByKey);
    const hasDocumentTranslation = source.sources.some(({ blockId, key }) =>
      readBlockI18nText(source.byBlockId, blockId, key, source.locale!),
    );
    if (hasPostPreviewTranslation(post, locale) || hasDocumentTranslation) {
      locales.add(locale);
    }
  }
  return [...locales];
}

function stablePublicUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.pathname.startsWith('/protected/')) return null;
    const signedParams = [
      'Expires',
      'Key-Pair-Id',
      'Policy',
      'Signature',
      'X-Amz-Credential',
      'X-Amz-Expires',
      'X-Amz-Signature',
    ];
    if (signedParams.some((param) => url.searchParams.has(param))) return null;
    return url.href;
  } catch {
    return null;
  }
}

function resolvePostSeoImage(
  post: SafePost,
  filesById: Record<string, SeoFile> | undefined,
  alt: string,
): SeoImage {
  const refreshed = post.thumbnailFileId ? filesById?.[post.thumbnailFileId] : undefined;
  const embedded = post.thumbnailFile as { renderCache?: RenderFileCache | null } | null;
  const caches = [refreshed?.renderCache, embedded?.renderCache];

  for (const cache of caches) {
    if (!cache) continue;
    const candidates = [
      cache.imageVariants?.xlarge,
      cache.imageVariants?.large,
      cache.imageVariants?.medium,
      cache.preview,
      cache.original,
      cache.thumbnails?.lg,
      cache.thumbnail?.lg,
    ];
    for (const candidate of candidates) {
      const url = stablePublicUrl(candidate?.url);
      if (!url) continue;
      return {
        url,
        alt,
        type: candidate?.mimeType ?? refreshed?.mimeType ?? undefined,
        width: candidate?.width ?? undefined,
        height: candidate?.height ?? undefined,
      };
    }
  }

  const publicUrl = stablePublicUrl(refreshed?.publicUrl);
  return {
    url: publicUrl ?? DEFAULT_SEO_IMAGE_URL,
    alt: publicUrl ? alt : 'Boutlet',
    type: publicUrl ? (refreshed?.mimeType ?? undefined) : undefined,
  };
}

function postRobots(post: SafePost): PostSeoData['robots'] {
  if (
    post.status !== 'PUBLISHED' ||
    post.deletedAt ||
    !cleanDate(post.publishedAt) ||
    post.visibility === 'PRIVATE' ||
    post.visibility === 'FOLLOWERS' ||
    post.channel?.visibility === 'PRIVATE' ||
    (post.channel?.status && post.channel.status !== 'ACTIVE')
  ) {
    return 'noindex,nofollow';
  }
  if (post.visibility === 'UNLISTED') return 'noindex,follow';
  return 'index,follow';
}

function absolutePostUrl(post: SafePost, locale?: PostSeoLocale) {
  return `${BOUTLET_SITE_ORIGIN}${getPostPath(post, locale)}`;
}

function cleanDate(value: unknown) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? value
    : undefined;
}

export function buildPostSeoData({
  post,
  filesById,
  paywallsByKey,
  lockedPaywallsByKey,
  evaluatedAt = Date.now(),
  language,
  urlLanguage,
  fallbackText,
}: {
  post: SafePost;
  filesById?: Record<string, SeoFile>;
  paywallsByKey?: RenderPaywallsByKey;
  lockedPaywallsByKey?: RenderLockedPaywallsByKey;
  /** The same page snapshot timestamp used by the rendered paywall markers. */
  evaluatedAt?: number;
  language: string;
  urlLanguage?: string | null;
  fallbackText: string;
}): PostSeoData {
  const originalLocale = normalizeLocale(post.lang) ?? 'ko';
  const access = getPostPublicAccess({
    accessMode: post.accessMode,
    document: post.document?.structure as unknown as PostDocumentV1 | null,
    paywallsByKey,
    lockedPaywallsByKey,
    now: evaluatedAt,
  });
  const publicPaywalls = Object.fromEntries(
    Object.entries(paywallsByKey ?? {}).filter(([, paywall]) =>
      isPaywallPubliclyAccessible(paywall, evaluatedAt),
    ),
  );
  // Purchases must not change the SEO content or reveal paid-only translations.
  const publicPost =
    post.accessMode === 'PREMIUM' && !access.isAccessibleForFree
      ? ({ ...post, document: null } as unknown as SafePost)
      : post;
  const availableLocales = getAvailablePostSeoLocales(publicPost, publicPaywalls);
  const requestedLocale = normalizeLocale(language);
  const contentLocale =
    requestedLocale && availableLocales.includes(requestedLocale)
      ? requestedLocale
      : originalLocale;
  const routeLocale = normalizeLocale(urlLanguage ?? '');
  const baseUrl = absolutePostUrl(post);
  const sourceLocaleUrl = absolutePostUrl(post, originalLocale);
  const hasLocalizedRoute = !!routeLocale && availableLocales.includes(routeLocale);
  const canonicalUrl = routeLocale
    ? hasLocalizedRoute
      ? absolutePostUrl(post, routeLocale)
      : sourceLocaleUrl
    : baseUrl;
  const copy = translatedSeoCopy(post, contentLocale);
  const originalTitle = post.title?.trim() ?? '';
  const titleSource = copy.title || originalTitle;
  const originalDescription = post.previewText?.trim() ?? '';
  let descriptionSource = copy.description || originalDescription;
  if (titleSource && descriptionSource.startsWith(titleSource)) {
    const rest = descriptionSource.slice(titleSource.length);
    if (!rest || /^[\s:：–—-]/u.test(rest)) {
      descriptionSource = rest.replace(/^[\s:：–—-]+/u, '');
    }
  }
  const title = normalizeMetaText(
    titleSource || descriptionSource.slice(0, 80) || fallbackText,
  )
    .slice(0, 60)
    .trim();
  const description = normalizeMetaText(descriptionSource || titleSource || fallbackText);
  const robots = postRobots(post);
  const indexable = robots === 'index,follow';
  const localeUrl = (locale: PostSeoLocale) => absolutePostUrl(post, locale);
  const alternateUrls = indexable
    ? [
        { hrefLang: 'x-default', href: baseUrl },
        ...availableLocales.map((locale) => ({
          hrefLang: locale,
          href: localeUrl(locale),
        })),
      ]
    : [];
  const ogAlternateLocales = indexable
    ? availableLocales
        .filter((locale) => locale !== contentLocale)
        .map((locale) => POST_OG_LOCALES[locale])
    : [];
  const image = resolvePostSeoImage(post, filesById, title);
  const authorUrl = post.author?.handle
    ? `${BOUTLET_SITE_ORIGIN}${userProfilePath(post.author.handle)}`
    : undefined;
  const publishedTime = cleanDate(post.publishedAt);
  const modifiedTime = cleanDate(post.lastEditedAt) ?? publishedTime;
  const section = post.channel?.name
    ? getLocalizedChannelName(post.channel, contentLocale)
    : typeof post.categories?.[0] === 'string'
      ? post.categories[0]
      : undefined;
  const tags = [
    ...new Set(
      (Array.isArray(post.tags) ? post.tags : [])
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
  const article: PostSeoData['article'] = {
    author: authorUrl,
    publishedTime,
    modifiedTime,
    section,
    tags,
  };
  const workType =
    post.type === 'ARTICLE'
      ? 'Article'
      : post.type === 'NOTE'
        ? 'SocialMediaPosting'
        : null;
  const workId = `${canonicalUrl}#post`;
  const sourceLanguage = postSourceLanguage(post.lang);
  const publicText = getPostPublicText(publicPost, contentLocale, publicPaywalls);
  const contentLanguages = new Set(publicText.languages);
  if (titleSource) {
    const lang = copy.title ? contentLocale : sourceLanguage;
    if (lang) contentLanguages.add(lang);
  }
  if (descriptionSource) {
    const lang = copy.description ? contentLocale : sourceLanguage;
    if (lang) contentLanguages.add(lang);
  }
  const languages = [...contentLanguages];
  const authorName = post.author?.displayName || post.author?.handle;
  const author: JsonLdNode | undefined = authorName
    ? {
        '@type': 'Person',
        ...(authorUrl && { '@id': `${authorUrl}#person`, url: authorUrl }),
        name: authorName,
      }
    : undefined;
  const workReference = (locale: PostSeoLocale) => ({
    '@type': workType,
    '@id': `${localeUrl(locale)}#post`,
    url: localeUrl(locale),
    inLanguage: locale,
  });
  // The unqualified URL negotiates a language but remains x-default/self-canonical.
  // Current localized routes only represent en/ja/ko sources. Do not label other
  // source languages as Korean merely because the existing URL policy falls back.
  const hasSourceLanguageRoute = normalizeLocale(post.lang) !== null;
  const isTranslation =
    contentLocale !== originalLocale && availableLocales.includes(contentLocale);
  const work: JsonLdNode | null = workType
    ? {
        '@type': workType,
        '@id': workId,
        url: canonicalUrl,
        // Meta title fallbacks are useful for browser tabs, not invented post headlines.
        ...(titleSource && { headline: titleSource.replace(/\s+/g, ' ').trim() }),
        description,
        ...(image.url !== DEFAULT_SEO_IMAGE_URL && {
          image: [
            {
              '@type': 'ImageObject',
              url: image.url,
              ...(image.width && { width: image.width }),
              ...(image.height && { height: image.height }),
            },
          ],
        }),
        ...(languages.length && {
          inLanguage: languages.length === 1 ? languages[0] : languages,
        }),
        ...(publishedTime && { datePublished: publishedTime }),
        ...(modifiedTime && { dateModified: modifiedTime }),
        ...(author && { author: authorUrl ? { '@id': `${authorUrl}#person` } : author }),
        publisher: { '@id': `${BOUTLET_SITE_ORIGIN}/#organization` },
        mainEntityOfPage: { '@id': `${canonicalUrl}#webpage` },
        ...(section && workType === 'Article' && { articleSection: section }),
        ...(tags.length && { keywords: tags }),
        ...(publicText.text && {
          [workType === 'Article' ? 'articleBody' : 'text']: publicText.text,
        }),
        ...(Number.isSafeInteger(post.commentCount) &&
          post.commentCount >= 0 && { commentCount: post.commentCount }),
        ...(Number.isSafeInteger(post.viewCount) &&
          post.viewCount >= 0 && {
            interactionStatistic: [
              {
                '@type': 'InteractionCounter',
                interactionType: { '@type': 'ViewAction' },
                userInteractionCount: post.viewCount,
              },
            ],
          }),
        isAccessibleForFree: access.isAccessibleForFree,
        ...(access.paidCssSelectors.length && {
          hasPart: access.paidCssSelectors.map((cssSelector) => ({
            '@type': 'WebPageElement',
            isAccessibleForFree: false,
            cssSelector,
          })),
        }),
        ...(hasSourceLanguageRoute && isTranslation
          ? {
              translationOfWork: workReference(originalLocale),
            }
          : hasSourceLanguageRoute && availableLocales.length > 1
            ? {
                workTranslation: availableLocales
                  .filter((locale) => locale !== originalLocale)
                  .map(workReference),
              }
            : {}),
      }
    : null;
  const jsonLd = indexable
    ? buildPageJsonLd({
        url: canonicalUrl,
        name: title,
        description,
        language: contentLocale,
        ...(work && { mainEntity: { '@id': workId } }),
        nodes: [...(author && authorUrl ? [author] : []), ...(work ? [work] : [])],
      })
    : null;

  return {
    title,
    description,
    canonicalUrl,
    pageUrl: canonicalUrl,
    locale: contentLocale,
    ogLocale: POST_OG_LOCALES[contentLocale],
    ogAlternateLocales,
    alternateUrls,
    image,
    robots,
    article,
    jsonLd,
  };
}
