import type { SafePost } from '~/common/types/data.types';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { getTimeAgo } from '~/lib/date';
import { useUiTranslation } from '~/lib/i18n';
import { formatCount, normalizeCount } from '~/lib/numbers/format-count';

export function ExploreIssueMeta({
  post,
  language,
}: {
  post: SafePost;
  language: string;
}) {
  const ui = useUiTranslation();
  const name = post.channel
    ? getLocalizedChannelName(post.channel, language)
    : post.author?.displayName || ui('explore.user_5c50d');
  const commentCount = normalizeCount(post.commentCount);
  const reactionCount = normalizeCount(post.reactionSummary?.total ?? post.reactionCount);
  const viewCount = normalizeCount(post.viewCount);
  const commentLabel = ui('explore.commentsValue_bbfac', {
    p0: commentCount.toLocaleString(language),
  });
  const reactionLabel = ui('explore.reactionsValue_88bb7', {
    p0: reactionCount.toLocaleString(language),
  });
  const viewLabel = ui('explore.viewsValue_e21da', {
    p0: viewCount.toLocaleString(language),
  });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs leading-relaxed text-muted-foreground">
      <span
        className={`max-w-full min-w-0 truncate ${post.channel ? 'text-brand-text' : ''}`}
        title={name}
      >
        {name}
      </span>
      <span className="inline-flex shrink-0 items-center gap-3 tabular-nums">
        <span title={commentLabel}>
          {ui('explore.comment_6d4e9')} {formatCount(commentCount, language)}
        </span>
        <span title={reactionLabel}>
          {ui('explore.reactions_1110c')} {formatCount(reactionCount, language)}
        </span>
        <span title={viewLabel}>
          {ui('explore.views_274b7')} {formatCount(viewCount, language)}
        </span>
      </span>
      {post.publishedAt && (
        <time
          dateTime={post.publishedAt}
          suppressHydrationWarning
          className="shrink-0 whitespace-nowrap"
        >
          {getTimeAgo(post.publishedAt, language)}
        </time>
      )}
    </div>
  );
}
