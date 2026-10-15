import type { SafePost } from '~/common/types/data.types';
import type { PostQuote } from '~/common/types/post-bout-context.types';
import { projectPostPreviewI18n } from '~/common/utils/post-preview-i18n';
import { getPostArticleThumbnail } from '~/components/domain/post/post-item/utils/post-article-preview';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';

/** Adapt the already access-filtered source, retaining its displayed author avatar. */
export function buildPostConnectionsSourceQuote(
  source: SafePost,
  filesById: Parameters<typeof getPostArticleThumbnail>[1],
): PostQuote {
  const i18n = projectPostPreviewI18n(source, {
    includePreviewText: source.accessMode !== 'PREMIUM',
  });
  const avatar = source.author?.currentAvatar;
  const cache = avatar?.renderCache;
  const avatarBlocked =
    avatar?.nsfwStatus === 'BLOCKED' ||
    avatar?.blockedReason === 'NSFW' ||
    cache?.nsfwStatus === 'BLOCKED' ||
    cache?.blockedReason === 'NSFW';
  return {
    id: source.id,
    kind: source.boutContext?.role ?? 'POST',
    authorPresentation: getPostAuthorPresentation(source),
    title: source.title,
    previewText: source.previewText,
    ...(i18n ? { i18n } : {}),
    lang: source.lang,
    publishedAt: source.publishedAt,
    author: source.author
      ? {
          displayName: source.author.displayName,
          handle: source.author.handle ?? '',
          // Match normal Post attribution: prefer the medium avatar derivative.
          avatarUrl: avatarBlocked
            ? null
            : cache?.derivatives?.md?.url || cache?.original?.url || null,
        }
      : null,
    thumbnail: getPostArticleThumbnail(source, filesById),
  };
}
