import type { SafePost } from '~/common/types/data.types';
import type { PostQuote } from '~/common/types/post-bout-context.types';
import {
  getPostArticlePreview,
  getPostArticleThumbnail,
} from '~/components/domain/post/post-item/utils/post-article-preview';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';

/** Adapt the already access-filtered source, retaining its displayed author avatar. */
export function buildPostConnectionsSourceQuote(
  source: SafePost,
  language: string,
  filesById: Parameters<typeof getPostArticleThumbnail>[1],
): PostQuote {
  const preview = getPostArticlePreview(source, language);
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
    title: preview.title,
    previewText: preview.description,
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
