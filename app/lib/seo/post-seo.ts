import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import {
  getPostCanonicalPath,
  getPostCanonicalVariants,
  getPostLocalization,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';
import { getPostSeoModifiedAt } from '~/common/utils/post-seo-policy';
import type {
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/components/domain/post/renderer/types/post-renderer.types';
import type { RenderFileCache } from '~/components/domain/post/renderer/types/post-renderer-resources.types';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { createUiTranslator } from '~/lib/i18n';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { normalizeMetaText } from '~/lib/utils';

import { BOUTLET_SITE_ORIGIN, DEFAULT_SEO_IMAGE_URL } from './constants';
import { buildPageJsonLd, type JsonLdNode } from './json-ld';
import { getPostPublicAccess, isPaywallPubliclyAccessible } from './post-access';
import { getPostPublicText, postSourceLanguage } from './post-public-text';

export type PostSeoLocale = string;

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
  ogLocale: string | null;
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

const POST_OG_LOCALES: Record<PostSeoLocale, string> = {
  en: 'en_US',
  ja: 'ja_JP',
  ko: 'ko_KR',
  es: 'es_ES',
  fr: 'fr_FR',
  de: 'de_DE',
  ru: 'ru_RU',
  zh: 'zh_CN',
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
    title: post.title?.trim() ? localizedText(i18n?.title, locale) : null,
    description: post.previewText?.trim()
      ? localizedText(i18n?.previewText, locale)
      : null,
  };
}

export function getAvailablePostSeoLocales(
  post: SafePost,
  paywallsByKey?: RenderPaywallsByKey,
): PostSeoLocale[] {
  return getPostLocalization(post, { paywallsByKey }).availableLocales;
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
  if (post.publicIndexable === false) return 'noindex,nofollow';
  return 'index,follow';
}

function cleanDate(value: unknown) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? value
    : undefined;
}

/** Viewer access to a quote is not evidence that its source may appear in public SEO. */
function publicQuoteReference(post: SafePost) {
  // Legacy topic summaries do not carry anonymous-public eligibility; never synthesize them.
  const quote = post.quote !== undefined ? post.quote : post.boutContext?.quote;
  if (
    !quote?.id ||
    quote.id === post.id ||
    (post.originalPostId && post.originalPostId !== quote.id) ||
    quote.accessStatus === 'UNAVAILABLE' ||
    quote.seo?.publicIndexable !== true ||
    (quote.seo.type !== 'ARTICLE' && quote.seo.type !== 'NOTE')
  )
    return null;

  // Source snapshots don't prove translated routes. Only use the verified neutral detail URL.
  const canonicalUrl = `${BOUTLET_SITE_ORIGIN}/posts/${encodeURIComponent(quote.id)}`;
  if (quote.seo.canonicalUrl !== canonicalUrl) return null;
  const reference: JsonLdNode = {
    '@type': 'WebPage',
    '@id': `${canonicalUrl}#webpage`,
    url: canonicalUrl,
  };
  const context = post.boutContext;
  const isDomainParent =
    (context?.role === 'MISSION' &&
      quote.kind === 'BOUT' &&
      context.topic?.post?.id === quote.id) ||
    (context?.role === 'SIGNAL' &&
      (context.mission
        ? quote.kind === 'MISSION' && context.mission.post?.id === quote.id
        : quote.kind === 'BOUT' && context.topic?.post?.id === quote.id));
  return { reference, isDomainParent };
}

export function buildPostSeoData({
  post,
  filesById,
  paywallsByKey,
  lockedPaywallsByKey,
  evaluatedAt = Date.now(),
  urlLanguage,
}: {
  post: SafePost;
  filesById?: Record<string, SeoFile>;
  paywallsByKey?: RenderPaywallsByKey;
  lockedPaywallsByKey?: RenderLockedPaywallsByKey;
  /** The same page snapshot timestamp used by the rendered paywall markers. */
  evaluatedAt?: number;
  /** UI preference is accepted for callers, but does not select SEO content. */
  language: string;
  urlLanguage?: string | null;
}): PostSeoData {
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
  // The public description and cover come from the authored purchase card, even
  // when the viewer owns the post and the loader includes its private body.
  const lockedPremium = post.accessMode === 'PREMIUM' && !access.isAccessibleForFree;
  const premiumCard = lockedPremium
    ? Object.values({ ...lockedPaywallsByKey, ...paywallsByKey }).find(
        (paywall) =>
          paywall.scope === 'POST' &&
          !('status' in paywall && paywall.status === 'DELETED'),
      )
    : undefined;
  const publicPost = lockedPremium
    ? {
        ...post,
        document: null,
        previewText: null,
        thumbnailFile: null,
        thumbnailFileId: premiumCard?.thumbnailFileId ?? null,
      }
    : post;
  const localization = getPostLocalization(publicPost, {
    paywallsByKey: publicPaywalls,
    now: evaluatedAt,
  });
  const {
    sourceLocale: originalLocale,
    availableLocales,
    languageNeutral,
  } = localization;
  const routePolicy = resolvePostLocaleRoute({
    postId: post.id,
    requestedLocale: urlLanguage,
    localization,
  });
  const contentLocale = routePolicy.contentLocale ?? 'und';
  // The same content URL must not acquire a different SEO title from UI preferences.
  const fallbackUi = createUiTranslator(contentLocale === 'und' ? 'en' : contentLocale);
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  const fallbackText = showAuthor
    ? fallbackUi('posts.postByAuthor', {
        name: post.author?.displayName || fallbackUi('posts.user_5c50d'),
      })
    : fallbackUi(
        post.boutContext?.role === 'MISSION'
          ? 'posts.boutRoleMission'
          : 'posts.boutRoleTopic',
      );
  const baseUrl = `${BOUTLET_SITE_ORIGIN}${getPostCanonicalPath(post.id, null, localization)}`;
  const canonicalUrl = `${BOUTLET_SITE_ORIGIN}${routePolicy.canonicalPath}`;
  const copy =
    contentLocale === originalLocale
      ? { title: null, description: null }
      : translatedSeoCopy(publicPost, contentLocale);
  const originalTitle = publicPost.title?.trim() ?? '';
  const titleSource = copy.title || originalTitle;
  const originalDescription =
    (lockedPremium ? premiumCard?.description : publicPost.previewText)?.trim() ?? '';
  const translatedDescription =
    lockedPremium && originalDescription && contentLocale !== originalLocale
      ? localizedText(premiumCard?.publicI18n?.description, contentLocale)
      : copy.description;
  let descriptionSource = translatedDescription || originalDescription;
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
  const robots = routePolicy.notFound ? 'noindex,nofollow' : postRobots(post);
  const indexable = robots === 'index,follow';
  const variants = getPostCanonicalVariants(post.id, localization);
  const translatedVariants = variants.filter(
    ({ locale }) => locale !== null && locale !== originalLocale,
  );
  const localeUrl = (locale: PostSeoLocale) =>
    `${BOUTLET_SITE_ORIGIN}${getPostCanonicalPath(post.id, locale, localization)}`;
  const alternateUrls =
    indexable && translatedVariants.length > 0
      ? [
          { hrefLang: 'x-default', href: baseUrl },
          ...variants.flatMap(({ locale, path }) =>
            locale ? [{ hrefLang: locale, href: `${BOUTLET_SITE_ORIGIN}${path}` }] : [],
          ),
        ]
      : [];
  const ogAlternateLocales =
    indexable && !languageNeutral
      ? availableLocales
          .filter((locale) => locale !== contentLocale)
          .map((locale) => POST_OG_LOCALES[locale])
      : [];
  const image = resolvePostSeoImage(publicPost, filesById, title);
  const hasPublicImage = image.url !== DEFAULT_SEO_IMAGE_URL;
  const authorUrl =
    showAuthor && post.author?.handle
      ? `${BOUTLET_SITE_ORIGIN}${userProfilePath(post.author.handle)}`
      : undefined;
  const publishedTime = cleanDate(post.publishedAt);
  const modifiedTime = getPostSeoModifiedAt(publicPost, routePolicy.contentLocale, {
    paywallsByKey: publicPaywalls,
    now: evaluatedAt,
  });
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
  const workId = `${canonicalUrl}#post`;
  const sourceLanguage = languageNeutral ? undefined : postSourceLanguage(post.lang);
  const publicText = getPostPublicText(publicPost, contentLocale, publicPaywalls);
  const contentLanguages = new Set(languageNeutral ? [] : publicText.languages);
  if (titleSource) {
    const lang = copy.title ? contentLocale : sourceLanguage;
    if (lang) contentLanguages.add(lang);
  }
  if (descriptionSource) {
    const lang = translatedDescription ? contentLocale : sourceLanguage;
    if (lang) contentLanguages.add(lang);
  }
  const languages = [...contentLanguages];
  const authorName = showAuthor
    ? post.author?.displayName || post.author?.handle
    : undefined;
  const author: JsonLdNode | undefined = authorName
    ? {
        '@type': 'Person',
        ...(authorUrl && { '@id': `${authorUrl}#person`, url: authorUrl }),
        name: authorName,
      }
    : undefined;
  // Forum markup requires actual post content. A locked purchase card describes access.
  const hasForumContent = !lockedPremium && (publicText.text || hasPublicImage);
  const workType =
    post.type === 'ARTICLE'
      ? 'Article'
      : post.type === 'NOTE'
        ? author && hasForumContent
          ? 'SocialMediaPosting'
          : 'CreativeWork'
        : null;
  // Related locales describe the translation relationship with a generic work reference.
  const workReference = (locale: string) => ({
    '@type': 'CreativeWork',
    '@id': `${localeUrl(locale)}#post`,
    url: localeUrl(locale),
    inLanguage: locale,
  });
  const hasSourceLanguageRoute = !languageNeutral && originalLocale !== null;
  const isTranslation =
    contentLocale !== originalLocale && availableLocales.includes(contentLocale);
  const quote = publicQuoteReference(post);
  const work: JsonLdNode | null = workType
    ? {
        '@type': workType,
        '@id': workId,
        url: canonicalUrl,
        // Meta title fallbacks are useful for browser tabs, not invented post headlines.
        ...(titleSource && { headline: titleSource.replace(/\s+/g, ' ').trim() }),
        description,
        ...(hasPublicImage && {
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
        ...(quote && {
          [workType === 'SocialMediaPosting' ? 'sharedContent' : 'citation']:
            quote.reference,
          ...(quote.isDomainParent && { about: quote.reference }),
        }),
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
              translationOfWork: workReference(originalLocale!),
            }
          : hasSourceLanguageRoute && translatedVariants.length > 0
            ? {
                workTranslation: translatedVariants.map(({ locale }) =>
                  workReference(locale!),
                ),
              }
            : {}),
      }
    : null;
  const jsonLd = indexable
    ? buildPageJsonLd({
        url: canonicalUrl,
        name: title,
        description,
        ...(contentLocale !== 'und' && { language: contentLocale }),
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
    ogLocale: POST_OG_LOCALES[contentLocale] ?? null,
    ogAlternateLocales,
    alternateUrls,
    image,
    robots,
    article,
    jsonLd,
  };
}
