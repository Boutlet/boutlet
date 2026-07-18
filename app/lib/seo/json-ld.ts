import type { SafePost } from '~/common/types/data.types';
import { getAvailablePostLocales } from '~/lib/seo/post-meta';
import { getPostPath, normalizeMetaText } from '~/lib/utils';
import {
  normalizePostI18nLocale,
  type PostI18nLocale,
  resolveLocalizedPostTitle,
} from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

const BOUTLET_SITE_ORIGIN = 'https://www.boutlet.io';
const BOUTLET_DEFAULT_OG_IMAGE =
  'https://cdn.boutlet.io/images/medium/logo-thumbnail.png';

function getPostThumbnailUrl(post: SafePost): string {
  return (
    (post.thumbnailFile?.renderCache?.imageVariants?.large?.url ??
      post.thumbnailFile?.renderCache?.imageVariants?.medium?.url ??
      post.thumbnailFile?.renderCache?.original?.url) ||
    BOUTLET_DEFAULT_OG_IMAGE
  );
}

type BuildSocialMediaPostingJsonLdArgs = {
  post: SafePost;
  /** 페이지 표시 언어 (urlLocale ?? post.lang) */
  lang: string;
  /** URL 경로 locale (있으면 해당 언어 URL 사용) */
  urlLocale?: PostI18nLocale | null;
  publisherName: string;
  siteOrigin?: string;
};

export function buildSocialMediaPostingJsonLd({
  post,
  lang,
  urlLocale = null,
  publisherName,
  siteOrigin = BOUTLET_SITE_ORIGIN,
}: BuildSocialMediaPostingJsonLdArgs): Record<string, unknown> {
  const description = post.contentText
    ? normalizeMetaText(post.contentText)
    : post.previewText
      ? normalizeMetaText(post.previewText)
      : '';

  const localizedTitle = resolveLocalizedPostTitle({
    i18n: post.i18n,
    fallbackTitle: post.title,
    lang,
  });

  const headline =
    localizedTitle ??
    (description
      ? `${post.author.displayName}: ${description.substring(0, 60)}`
      : post.author.displayName);

  const workType = post.type === 'ARTICLE' ? 'Article' : 'SocialMediaPosting';
  const pageLocale = normalizePostI18nLocale(lang);
  const originalLocale = normalizePostI18nLocale(post.lang);
  const available = getAvailablePostLocales(post);
  const hasTranslations = available.length > 1;
  const isTranslationPage = Boolean(
    pageLocale && originalLocale && pageLocale !== originalLocale,
  );

  // og:url 과 동일: URL locale이 있으면 해당 경로, 없으면 기본 경로
  const postPath = urlLocale ? getPostPath(post, urlLocale) : getPostPath(post);
  const postUrl = `${siteOrigin}${postPath}`;
  const originalPath = originalLocale
    ? getPostPath(post, originalLocale)
    : getPostPath(post);
  const originalUrl = `${siteOrigin}${originalPath}`;

  const imageUrl = getPostThumbnailUrl(post);
  const datePublished = post.publishedAt;
  const dateModified = post.lastEditedAt ?? post.publishedAt;

  const author: Record<string, unknown> = {
    '@type': 'Person',
    name: post.author.displayName,
  };
  if (post.author.handle) {
    author.url = `${siteOrigin}/@${post.author.handle}`;
  }

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': workType,
    '@id': postUrl,
    headline,
    description,
    url: postUrl,
    datePublished,
    dateModified,
    author,
    publisher: {
      '@type': 'Organization',
      name: publisherName,
      url: siteOrigin,
      logo: {
        '@type': 'ImageObject',
        url: BOUTLET_DEFAULT_OG_IMAGE,
      },
    },
    image: [imageUrl],
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
  };

  if (pageLocale) {
    jsonLd.inLanguage = pageLocale;
  }

  // 원문 페이지 + 번역 존재 → workTranslation
  if (hasTranslations && !isTranslationPage && originalLocale) {
    jsonLd.workTranslation = available
      .filter((locale) => locale !== originalLocale)
      .map((locale) => {
        const translationUrl = `${siteOrigin}${getPostPath(post, locale)}`;
        return {
          '@type': workType,
          '@id': translationUrl,
          url: translationUrl,
          inLanguage: locale,
        };
      });
  }

  // 번역 페이지 → translationOfWork
  if (hasTranslations && isTranslationPage && originalLocale) {
    jsonLd.translationOfWork = {
      '@type': workType,
      '@id': originalUrl,
      url: originalUrl,
      inLanguage: originalLocale,
    };
  }

  return jsonLd;
}

type BuildChannelCollectionPageJsonLdArgs = {
  channel: {
    slug: string;
    name: string;
    description: string | null;
    shortDescription: string | null;
  };
  publisherName: string;
  siteOrigin?: string;
};

export function buildChannelCollectionPageJsonLd({
  channel,
  publisherName,
  siteOrigin = BOUTLET_SITE_ORIGIN,
}: BuildChannelCollectionPageJsonLdArgs): Record<string, unknown> {
  const channelUrl = `${siteOrigin}/channels/${encodeURIComponent(channel.slug)}`;
  const description = channel.description ?? channel.shortDescription ?? '';

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: channel.name,
    description,
    url: channelUrl,
    isPartOf: {
      '@type': 'WebSite',
      name: publisherName,
      url: siteOrigin,
    },
    publisher: {
      '@type': 'Organization',
      name: publisherName,
      url: siteOrigin,
    },
  };
}

export function buildDefaultJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Boutlet',
    alternateName: '바울렛',
    url: BOUTLET_SITE_ORIGIN,
  };
}
