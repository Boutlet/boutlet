import type { ChannelHighlightPost } from '~/lib/channels/channel-directory.types';

function localizedStrings(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/** Allowlist both scalars and localized fields before sending a directory card. */
export function toChannelHighlightPost(post: ChannelHighlightPost): ChannelHighlightPost {
  const translations = post.i18n;
  const i18n =
    translations && typeof translations === 'object' && !Array.isArray(translations)
      ? {
          title: localizedStrings(translations.title),
          previewText: localizedStrings(translations.previewText),
        }
      : null;
  return {
    id: post.id,
    title: post.title,
    previewText: post.previewText,
    i18n,
    commentCount: post.commentCount,
    reactionCount: post.reactionCount,
    viewCount: post.viewCount,
  };
}
