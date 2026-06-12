import type { SafePost } from '~/common/types/data.types';
import { getPostPath, normalizeMetaText } from '~/lib/utils';
import { resolveLocalizedPostTitle } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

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
  lang: string;
  publisherName: string;
  siteOrigin?: string;
};

export function buildSocialMediaPostingJsonLd({
  post,
  lang,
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

  const postPath = getPostPath(post);
  const postUrl = `${siteOrigin}${postPath}`;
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

  return {
    '@context': 'https://schema.org',
    '@type': post.type === 'ARTICLE' ? 'Article' : 'SocialMediaPosting',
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
